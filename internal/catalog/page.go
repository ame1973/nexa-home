// Package catalog selects ordered service IDs for the admin catalog.
package catalog

import (
	"context"
	"database/sql"
	"errors"
	"slices"
	"strings"

	"golang.org/x/text/collate"
	"golang.org/x/text/language"
)

type Filter struct {
	Category, Tag, Visibility, Search, Sort string
	Locale                                  language.Tag
	Page, PageSize                          int
}

type Page struct {
	IDs                []string
	Total              int
	PreviousID, NextID string
}

type serviceMatch struct{ id, category, name string }

// Select reads lightweight fields for matching and one neighbor on each
// side when manual reordering can cross a page boundary.
func Select(ctx context.Context, tx *sql.Tx, filter Filter) (Page, error) {
	var result Page
	if filter.Page < 1 || filter.PageSize < 1 {
		return result, errors.New("invalid service page")
	}
	where := " WHERE 1=1"
	var args []any
	if filter.Category == "none" {
		where += " AND s.category_id IS NULL"
	} else if filter.Category != "" {
		where += " AND s.category_id=?"
		args = append(args, filter.Category)
	}
	if filter.Tag != "" {
		where += " AND EXISTS (SELECT 1 FROM service_tags st WHERE st.service_id=s.id AND st.tag_id=?)"
		args = append(args, filter.Tag)
	}
	if filter.Visibility != "" {
		where += " AND s.is_visible=?"
		args = append(args, filter.Visibility == "visible")
	}
	order := filter.Sort
	term := strings.ToLower(strings.TrimSpace(filter.Search))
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
	size := filter.PageSize
	if !nameOrder && term == "" {
		if err := tx.QueryRowContext(ctx, "SELECT COUNT(*) FROM services s"+where, args...).Scan(&result.Total); err != nil {
			return result, err
		}
		if filter.Page-1 > result.Total/size {
			return result, nil
		}
		offset := (filter.Page - 1) * size
		start = min(offset, 1)
		statement += " LIMIT ? OFFSET ?"
		args = append(args, size+start+1, offset-start)
	}
	rows, err := tx.QueryContext(ctx, statement, args...)
	if err != nil {
		return result, err
	}
	defer rows.Close()
	var matches []serviceMatch
	for rows.Next() {
		var m serviceMatch
		if term == "" {
			if err := rows.Scan(&m.id, &m.category, &m.name); err != nil {
				return result, err
			}
		} else {
			var description, category, tags string
			if err := rows.Scan(&m.id, &m.category, &m.name, &description, &category, &tags); err != nil {
				return result, err
			}
			text := strings.ToLower(strings.Join([]string{m.name, description, category, tags}, "\n"))
			if slices.ContainsFunc(terms, func(word string) bool { return !strings.Contains(text, word) }) {
				continue
			}
		}
		matches = append(matches, m)
	}
	if err := rows.Err(); err != nil {
		return result, err
	}
	if nameOrder {
		comparator := collate.New(filter.Locale, collate.Loose, collate.Numeric)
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
		if filter.Page-1 > result.Total/size {
			return result, nil
		}
		start = (filter.Page - 1) * size
	}
	if start >= len(matches) {
		return result, nil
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

	result.IDs = ids
	return result, nil
}
