package api

import (
	"fmt"
	"testing"

	"github.com/google/uuid"
)

func batchItems(services ...Service) []batchServiceItem {
	items := make([]batchServiceItem, len(services))
	for i, service := range services {
		items[i] = batchServiceItem{ID: service.ID, UpdatedAt: service.UpdatedAt}
	}
	return items
}

func TestBatchServicesAtomicUpdates(t *testing.T) {
	h := adminHarness(t)
	target := h.category("Target", true)
	tag := h.tag("Shared")
	first := h.service(serviceInput("First"))
	input := serviceInput("Hidden")
	input.IsVisible = false
	second := h.service(input)
	occupied := serviceInput("Already in target")
	occupied.CategoryID = &target.ID
	existing := h.service(occupied)
	request := batchServiceInput{Items: batchItems(first, second), Action: "category", TargetID: &target.ID}
	h.request("POST", "/api/v1/admin/services/batch", request, 204)
	movedFirst := readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+first.ID, nil, 200))
	movedSecond := readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+second.ID, nil, 200))
	if movedFirst.CategoryID == nil || *movedFirst.CategoryID != target.ID || movedFirst.Position != existing.Position+1 || movedSecond.Position != existing.Position+2 || movedSecond.IsVisible {
		t.Fatal("batch move did not preserve order and visibility")
	}
	if movedFirst.Links[0] != first.Links[0] || movedFirst.CreatedAt != first.CreatedAt {
		t.Fatal("batch move changed unrelated service data")
	}
	request = batchServiceInput{Items: batchItems(movedFirst, movedSecond), Action: "addTag", TargetID: &tag.ID}
	h.request("POST", "/api/v1/admin/services/batch", request, 204)
	movedFirst = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+first.ID, nil, 200))
	movedSecond = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+second.ID, nil, 200))
	if len(movedFirst.TagIDs) != 1 || movedFirst.TagIDs[0] != tag.ID || len(movedSecond.TagIDs) != 1 {
		t.Fatal("tag was not added to both services")
	}
	request = batchServiceInput{Items: batchItems(movedFirst, movedSecond), Action: "removeTag", TargetID: &tag.ID}
	h.request("POST", "/api/v1/admin/services/batch", request, 204)
	movedFirst = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+first.ID, nil, 200))
	movedSecond = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+second.ID, nil, 200))
	if len(movedFirst.TagIDs) != 0 || len(movedSecond.TagIDs) != 0 {
		t.Fatal("tag was not removed")
	}
	h.request("POST", "/api/v1/admin/services/batch", batchServiceInput{Items: batchItems(movedFirst, movedSecond), Action: "hide"}, 204)
	movedFirst = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+first.ID, nil, 200))
	movedSecond = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+second.ID, nil, 200))
	if movedFirst.IsVisible || movedSecond.IsVisible {
		t.Fatal("batch hide failed")
	}
	h.request("POST", "/api/v1/admin/services/batch", batchServiceInput{Items: batchItems(movedFirst, movedSecond), Action: "show"}, 204)
	movedFirst = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+first.ID, nil, 200))
	movedSecond = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+second.ID, nil, 200))
	if !movedFirst.IsVisible || !movedSecond.IsVisible {
		t.Fatal("batch show failed")
	}
	h.request("POST", "/api/v1/admin/services/batch", batchServiceInput{Items: batchItems(movedFirst), Action: "category"}, 204)
	uncategorized := readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+first.ID, nil, 200))
	if uncategorized.CategoryID != nil {
		t.Fatal("batch uncategorize failed")
	}
}

func TestBatchServicesConflictsAndAuthorization(t *testing.T) {
	h := adminHarness(t)
	first := h.service(serviceInput("First"))
	second := h.service(serviceInput("Second"))
	changed := inputFromService(second)
	changed.Name = "Changed elsewhere"
	h.request("PUT", "/api/v1/admin/services/"+second.ID, changed, 200)
	batch := batchServiceInput{Items: batchItems(first, second), Action: "hide"}
	h.request("POST", "/api/v1/admin/services/batch", batch, 409)
	stillFirst := readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+first.ID, nil, 200))
	if !stillFirst.IsVisible || stillFirst.UpdatedAt != first.UpdatedAt {
		t.Fatal("a conflict partially applied the batch")
	}
	batch.Items = append(batchItems(first), batchServiceItem{ID: uuid.NewString(), UpdatedAt: first.UpdatedAt})
	h.request("POST", "/api/v1/admin/services/batch", batch, 409)
	batch.Items = append(batchItems(first), batchServiceItem{ID: first.ID, UpdatedAt: second.UpdatedAt})
	h.request("POST", "/api/v1/admin/services/batch", batch, 400)
	batch.Items = batchItems(first)
	batch.Action = "addTag"
	h.request("POST", "/api/v1/admin/services/batch", batch, 400)
	missing := uuid.NewString()
	batch.TargetID = &missing
	h.request("POST", "/api/v1/admin/services/batch", batch, 409)
	batch.Action = "show"
	h.request("POST", "/api/v1/admin/services/batch", batch, 400)
	batch.TargetID = nil
	csrf, cookie := h.csrf, h.cookie
	h.csrf = ""
	h.request("POST", "/api/v1/admin/services/batch", batch, 403)
	h.cookie = nil
	h.request("POST", "/api/v1/admin/services/batch", batch, 401)
	h.csrf, h.cookie = csrf, cookie
}

func TestBatchTagLimitRollsBackEveryService(t *testing.T) {
	h := adminHarness(t)
	first := h.service(serviceInput("First"))
	input := serviceInput("Full")
	for i := range 20 {
		input.TagIDs = append(input.TagIDs, h.tag(fmt.Sprintf("Tag %d", i)).ID)
	}
	full := h.service(input)
	extra := h.tag("Extra")
	h.request("POST", "/api/v1/admin/services/batch", batchServiceInput{Items: batchItems(first, full), Action: "addTag", TargetID: &extra.ID}, 409)
	first = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+first.ID, nil, 200))
	full = readResponse[Service](t, h.request("GET", "/api/v1/admin/services/"+full.ID, nil, 200))
	if len(first.TagIDs) != 0 || len(full.TagIDs) != 20 {
		t.Fatal("tag limit failure partially changed services")
	}
}
