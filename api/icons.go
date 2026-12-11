package contract

import (
	_ "embed"
	"encoding/json"
	"slices"
)

//go:embed icons.json
var iconDocument []byte

//go:embed service_catalog_icons.json
var catalogIconDocument []byte

var iconNames = func() []string {
	var names []string
	if err := json.Unmarshal(iconDocument, &names); err != nil {
		panic(err)
	}
	return names
}()

var serviceCatalogIconNames = func() []string {
	var names []string
	if err := json.Unmarshal(catalogIconDocument, &names); err != nil {
		panic(err)
	}
	return names
}()

func IsIcon(name string) bool { return slices.Contains(iconNames, name) }

// IsServiceCatalogIcon accepts only logos in the pinned local catalog.
func IsServiceCatalogIcon(name string) bool {
	return slices.Contains(serviceCatalogIconNames, name)
}
