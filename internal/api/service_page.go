package api

import (
	"context"
	"database/sql"
	"net/http"
	"net/url"

	"golang.org/x/text/language"

	"nexa-home/internal/auth"
	"nexa-home/internal/catalog"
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

func (s *Server) filteredServices(ctx context.Context, tx *sql.Tx, query url.Values, result *ServicePage) error {
	category, tag, visibility := query.Get("category"), query.Get("tag"), query.Get("visibility")
	if category != "" && category != "none" && !validID(category) {
		return invalid("category", "Use a category ID or none")
	}
	if tag != "" && !validID(tag) {
		return invalid("tag", "Use a tag ID")
	}
	if visibility != "" && visibility != "visible" && visibility != "hidden" {
		return invalid("visibility", "Use visible or hidden")
	}
	order := query.Get("sort")
	if order != "" && order != "manual" && order != "asc" && order != "desc" {
		return invalid("sort", "Use manual, asc or desc")
	}
	locale, err := language.Parse(query.Get("locale"))
	if query.Get("locale") != "" && err != nil {
		return invalid("locale", "Use a language tag")
	}
	page, err := s.searchIndex.Select(ctx, tx, catalog.Filter{
		Category: category, Tag: tag, Visibility: visibility,
		Search: query.Get("q"), Sort: order, Locale: locale,
		Page: result.Page, PageSize: result.PageSize,
	})
	if err != nil {
		return err
	}
	result.Total = page.Total
	result.PreviousID = page.PreviousID
	result.NextID = page.NextID
	if len(page.IDs) == 0 {
		return nil
	}
	result.Items, err = readServicePage(ctx, tx, page.IDs)
	return err
}
