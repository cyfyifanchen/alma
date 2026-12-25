// Package checkin defines the preview wire format without importing a
// live client or any API transport into the standalone sample.
package checkin

// Preview only contains the selected evidence. It deliberately
// carries no raw conversation transcript, filesystem path or thread ID.
type Preview struct {
	Reason    string   `json:"reason"`
	Scope     string   `json:"scope"`
	CheckedAt string   `json:"checkedAt"`
	Sources   []Source `json:"sources"`
}

type Source struct {
	Kind   string `json:"kind"`
	Origin string `json:"origin"`
	At     string `json:"at,omitempty"`
	Label  string `json:"label,omitempty"`
	Text   string `json:"text"`
}
