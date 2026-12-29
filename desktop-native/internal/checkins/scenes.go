package checkins

import (
	"embed"
	"sync"
	"time"

	"github.com/egoist/mygo/ui"
)

// All illustrations ship in the app. Rendering an account preview never
// requests an external image or reveals the time of the request.
//
//go:embed scenes/*.jpg
var illustrations embed.FS

type scene struct {
	color          string
	focusX, focusY float32
	image          func() ui.ImageSource
}

func localScene(color, name string, x, y float32) scene {
	return scene{color, x, y, sync.OnceValue(func() ui.ImageSource {
		b, err := illustrations.ReadFile("scenes/" + name + ".jpg")
		if err != nil {
			return nil
		}
		image, _ := ui.DecodeImage(b)
		return image
	})}
}

var scenes = [...]scene{
	localScene("#073A83", "morning", .85, .57),
	localScene("#07518B", "noon", .765, .565),
	localScene("#152E6D", "dusk", .755, .58),
}

// Keep the face, train and skyline clear when the available height varies.
func (s scene) crop(r ui.Rect) ui.Rect {
	const aspect = 1040.0 / 585.0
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
	ink, text := ui.Hex(sc.color), ui.Hex("#FFFFFF")
	width, _ := c.Size()
	compact := width < 510
	height, pad, size := float32(166), float32(21), float32(23)
	if compact {
		height, pad, size = 124, 14, 18
	} else if width < 680 {
		// Keep the time with its AM/PM suffix in a narrow portrait view.
		pad, size = 17, 19
	}
	panel := ui.Column(c.Key("decision")).MinHeight(height).Radius(12).Clip().Background(ink).Justify(ui.Center)
	if art := sc.image(); art != nil {
		// Absolute children paint over normal children in MyGo. The whole
		// illustration belongs to the panel background, behind live text.
		panel.Draw(func(pt *ui.Painter, r ui.Rect) {
			pt.Clip(r, 12, func() {
				scene := ui.Rect{X: r.X + .19*r.W, Y: r.Y, W: r.W * .81, H: r.H}
				pt.Image(art, sc.crop(scene), ui.Cover)
				pt.FillGradient(r, ui.LinearGradient{
					Angle: 90, Stops: []ui.GradientStop{
						{Color: ink, At: 0}, {Color: ink, At: .25}, {Color: ink.Alpha(.91), At: .48}, {Color: ink.Alpha(.68), At: .58}, {Color: ink.Alpha(0), At: .725},
					},
				}, 0)
			})
		})
	}
	panel.Children(func() {
		ui.Column(c).WidthPercent(63).Gap(8).Padding(pad).Children(func() {
			sub := label
			if value := checkInTime(stamp, moment >= 0, "15:04"); value != "" {
				sub += "   ·   " + value
			}
			ui.Text(c, sub).FontSize(12).FontWeight(530).LineHeight(1.35).TextColor(text.Alpha(.9))
			ui.Text(c, title).FontSize(size).FontWeight(620).LineHeight(1.2).TextColor(text)
			if !compact {
				ui.Text(c, description).FontSize(13).LineHeight(1.46).TextColor(text.Alpha(.97))
			}
		})
	})
	if compact {
		ui.Text(c, description).FontSize(14).LineHeight(1.45).TextColor(body)
	}
}
