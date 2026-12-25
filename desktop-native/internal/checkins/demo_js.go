//go:build js && wasm && everos_demo

package checkins

import (
	"math"
	"time"

	"github.com/egoist/mygo/ui"

	"github.com/yetone/alma/desktop-native/internal/i18n"
	"github.com/yetone/alma/desktop-native/internal/theme"
)

// Demo shares the native sample controls and rendering with Settings.
// It has no App, API client, model, editable settings or user profile.
func Demo(language string, dark bool, moment *int, changed func(int, int)) func(*ui.Context) {
	i18n.SetLanguage(language)
	previous, height := -1, 0
	var measuredWidth float32
	p := theme.For(dark)
	return func(c *ui.Context) {
		c.SetTheme(p.UI())
		width, _ := c.Size()
		padding := float32(22)
		if width < 520 {
			padding = 12
		}
		ui.Column(c).Fill().Background(p.Background).Children(func() {
			ui.Scroll(c).Grow(1).Children(func() {
				ui.Column(c).FillWidth().AlignItems(ui.Center).Children(func() {
					block := ui.Column(c).FillWidth().MaxWidth(880).Padding(padding).Gap(14)
					block.Children(func() {
						Example(c, p, moment)
					})
					// Bounds is from the preceding frame. Recheck after a selection
					// or viewport change so the article has no inner scroll trap.
					if *moment != previous || measuredWidth != width {
						previous, measuredWidth = *moment, width
						height = 0
						c.After(time.Millisecond * 16)
					} else if h := int(math.Ceil(float64(block.Bounds().H))); h > 0 && h != height {
						height = h
						changed(previous, height)
					}
				})
			})
		})
	}
}
