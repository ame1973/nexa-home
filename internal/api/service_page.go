package api

import (
	"context"
	"database/sql"
	"net/http"
	"net/url"
	"slices"
	"strings"

	"golang.org/x/text/collate"
	"golang.org/x/text/language"
	"nexa-home/internal/auth"
)

func (s *Server) serviceOrder(w http.ResponseWriter, r *http.Request, _ auth.Session) error {
	query, err := queries(r, "category")
	if err != nil {
		return err
	}
	category := query.Get("category")
	var id any
	if category != "none" {
		if !validID(category) {
			return invalid("category", "Use a category ID or none")
		}
		id = category
	}
	rows, err := s.database.QueryContext(r.Context(), "SELECT id FROM services WHERE category_id IS ? ORDER BY position,id", id)
	if err != nil {
		return err
	}
	defer rows.Close()
	ids := []string{}
	for rows.Next() {
		var value string
		if err := rows.Scan(&value); err != nil {
			return err
		}
		ids = append(ids, value)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	rows.Close()
	return jsonResponse(w, http.StatusOK, ids)
}

type serviceMatch struct{ id, category, name string }

func serviceFilter(query url.Values) (string, []any, error) {
	where := " WHERE 1=1"
	var args []any
	if category := query.Get("category"); category == "none" {
		where += " AND s.category_id IS NULL"
	} else if category != "" {
		if !validID(category) {
			return "", nil, invalid("category", "Use a category ID or none")
		}
		where += " AND s.category_id=?"
		args = append(args, category)
	}
	if tag := query.Get("tag"); tag != "" {
		if !validID(tag) {
			return "", nil, invalid("tag", "Use a tag ID")
		}
		where += " AND EXISTS (SELECT 1 FROM service_tags st WHERE st.service_id=s.id AND st.tag_id=?)"
		args = append(args, tag)
	}
	switch query.Get("visibility") {
	case "visible":
		where += " AND s.is_visible=1"
	case "hidden":
		where += " AND s.is_visible=0"
	case "":
	default:
		return "", nil, invalid("visibility", "Use visible or hidden")
	}
	return where, args, nil
}

// Only hydrate links, tags and monitor settings for the requested page.
// Read one neighbor on either side to allow moves across page boundaries.
func filteredServices(ctx context.Context, tx *sql.Tx, query url.Values, result *ServicePage) error {
	where, args, err := serviceFilter(query)
	if err != nil {
		return err
	}
	order := query.Get("sort")
	if order != "" && order != "manual" && order != "asc" && order != "desc" {
		return invalid("sort", "Use manual, asc or desc")
	}
	locale, err := language.Parse(query.Get("locale"))
	if query.Get("locale") != "" && err != nil {
		return invalid("locale", "Use a language tag")
	}
	term := strings.ToLower(strings.TrimSpace(query.Get("q")))
	terms := strings.Fields(term)
	if order == "" && term != "" {
		terms = []string{term}
	}
	nameOrder := order == "asc" || order == "desc"
	fields := "s.id,COALESCE(s.category_id,''),s.name"
	if term != "" {
		fields += `,s.description,COALESCE(c.name,''),COALESCE((SELECT group_concat(t.name,char(10)) FROM service_tags st JOIN tags t ON st.tag_id=t.id WHERE st.service_id=s.id),'')`
	}
	statement := "SELECT " + fields + " FROM services s LEFT JOIN categories c ON c.id=s.category_id" + where
	if order == "manual" {
		statement += " ORDER BY c.id IS NULL,c.position,c.id,s.position,s.id"
	} else if !nameOrder {
		statement += " ORDER BY s.position,s.id"
	}
	start := 0
	size := result.PageSize
	if !nameOrder && term == "" {
		if err := tx.QueryRowContext(ctx, "SELECT COUNT(*) FROM services s"+where, args...).Scan(&result.Total); err != nil {
			return err
		}
		if result.Page-1 > result.Total/size {
			return nil
		}
		offset := (result.Page - 1) * size
		start = min(offset, 1)
		statement += " LIMIT ? OFFSET ?"
		args = append(args, size+start+1, offset-start)
	}
	rows, err := tx.QueryContext(ctx, statement, args...)
	if err != nil {
		return err
	}
	defer rows.Close()
	var matches []serviceMatch
	for rows.Next() {
		var m serviceMatch
		if term == "" {
			if err := rows.Scan(&m.id, &m.category, &m.name); err != nil {
				return err
			}
		} else {
			var description, category, tags string
			if err := rows.Scan(&m.id, &m.category, &m.name, &description, &category, &tags); err != nil {
				return err
			}
			text := strings.ToLower(strings.Join([]string{m.name, description, category, tags}, "\n"))
			if slices.ContainsFunc(terms, func(word string) bool { return !strings.Contains(text, word) }) {
				continue
			}
		}
		matches = append(matches, m)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	if nameOrder {
		comparator := collate.New(locale, collate.Loose, collate.Numeric)
		slices.SortFunc(matches, func(a, b serviceMatch) int {
			diff := comparator.CompareString(a.name, b.name)
			if diff == 0 {
				return strings.Compare(a.id, b.id)
			}
			if order == "desc" {
				return -diff
			}
			return diff
		})
	}
	if nameOrder || term != "" {
		result.Total = len(matches)
		if result.Page-1 > result.Total/size {
			return nil
		}
		start = (result.Page - 1) * size
	}
	if start >= len(matches) {
		return nil
	}
	end := min(start+size, len(matches))
	if order == "manual" && start > 0 && matches[start-1].category == matches[start].category {
		result.PreviousID = matches[start-1].id
	}
	if order == "manual" && end < len(matches) && matches[end-1].category == matches[end].category {
		result.NextID = matches[end].id
	}
	ids := make([]string, 0, end-start)
	for _, match := range matches[start:end] {
		ids = append(ids, match.id)
	}
	result.Items, err = readServicePage(ctx, tx, ids)
	return err
}
