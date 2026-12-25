package checkins

import (
	"embed"
	"sync"
	"time"

	"github.com/egoist/mygo/ui"
)

// All artwork ships in the app. Rendering an account preview never
// requests an external image or reveals the time of the request.
//
//go:embed scenes/*.jpg
var illustrations embed.FS

type scene struct {
	focusX, focusY float32
	image          func() ui.ImageSource
}

func localScene(name string, x, y float32) scene {
	return scene{x, y, sync.OnceValue(func() ui.ImageSource {
		b, err := illustrations.ReadFile("scenes/" + name + ".jpg")
		if err != nil {
			return nil
		}
		image, _ := ui.DecodeImage(b)
		return image
	})}
}

var scenes = [...]scene{
	localScene("morning", .75, .42),
	localScene("noon", .73, .47),
	localScene("dusk", .74, .47),
}

// Keep the portrait, glass and horizon clear when the available height varies.
func (s scene) crop(r ui.Rect) ui.Rect {
	const aspect = 2.0
	w, h := max(r.W, r.H*aspect), max(r.H, r.W/aspect)
	return ui.Rect{X: r.X - (w-r.W)*s.focusX, Y: r.Y - (h-r.H)*s.focusY, W: w, H: h}
}

// The sample uses its recorded Shanghai timeline. Real previews follow
// the same local clock as their timestamp. This never affects scheduling.
func sceneIndex(moment int, stamp string) int {
	if moment >= 0 && moment < len(scenes) {
		return moment
	}
	now, err := time.Parse(time.RFC3339, stamp)
	if err != nil {
		return 0
	}
	h := now.Local().Hour()
	switch {
	case h < 5 || h >= 17:
		return 2
	case h >= 12:
		return 1
	default:
		return 0
	}
}

// Banner is shared by the initial prompt, the real preview, and the example.
// On small screens the explanation gets its own row below the illustration.
func Banner(c *ui.Context, moment int, stamp, label, title, description string, body ui.Color) {
	sc := scenes[sceneIndex(moment, stamp)]
	ink, text := ui.Hex("#151413"), ui.Hex("#FFFFFF")
	width, _ := c.Size()
	compact := width < 510
	height, pad, size := float32(154), float32(22), float32(23)
	if compact {
		height, pad, size = 112, 14, 18
	} else if width < 680 {
		// In the two-column tablet layout, keep room for the time
		// and its AM/PM suffix before reducing the photograph.
		pad, size = 17, 19
	}
	// Only the right-hand plate can paint artwork. Reserve the entire
	// left column for text, including long labels and large type.
	const plate = .405
	const radius = 8
	panel := ui.Column(c.Key("decision")).MinHeight(height).Radius(radius).Clip().Background(ink).Justify(ui.Center)
	if art := sc.image(); art != nil {
		panel.Draw(func(pt *ui.Painter, r ui.Rect) {
			edge := r.X + (1-plate)*r.W
			right := ui.Rect{X: edge, Y: r.Y, W: plate * r.W, H: r.H}
			// The left half of the 2:1 print is blank space. The printed
			// half is the same crop that appears on the launch poster.
			artboard := ui.Rect{X: r.X + .235*r.W, Y: r.Y, W: .765 * r.W, H: r.H}
			pt.Clip(r, radius, func() {
				pt.Clip(right, 0, func() { pt.Image(art, sc.crop(artboard), ui.Cover) })
			})
		})
	}
	panel.Children(func() {
		ui.Column(c).WidthPercent((1 - plate) * 100).Gap(8).Padding(pad).Children(func() {
			sub := label
			if value := checkInTime(stamp, moment >= 0, "15:04"); value != "" {
				sub += "   ·   " + value
			}
			ui.Row(c).AlignItems(ui.Center).Gap(8).Children(func() {
				ui.Column(c).Gap(3).Shrink(0).Children(func() {
					for range 2 {
						ui.Box(c).Size(5, 5).Radius(3).Background(ui.Hex("#FF4931"))
					}
				})
				ui.Text(c, sub).MinWidth(0).FontSize(12).FontWeight(570).LineHeight(1.35).TextColor(text.Alpha(.95))
			})
			ui.Text(c, title).FontSize(size).FontWeight(660).LineHeight(1.21).TextColor(text)
			if !compact {
				ui.Text(c, description).FontSize(13).LineHeight(1.46).TextColor(text.Alpha(.85))
			}
		})
	})
	if compact {
		ui.Text(c, description).FontSize(14).LineHeight(1.45).TextColor(body)
	}
}
