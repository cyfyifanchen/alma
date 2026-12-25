//go:build js && wasm && everos_demo

// A standalone build of the read-only sample from Alma's Check-ins settings.
package main

import (
	"log"
	"syscall/js"

	"github.com/egoist/mygo"
	"github.com/egoist/mygo/ui"
	"github.com/yetone/alma/desktop-native/internal/checkins"
)

func main() {
	query := js.Global().Get("URLSearchParams").New(js.Global().Get("location").Get("search"))
	lang := "en"
	if query.Call("get", "lang").String() == "zh" {
		lang = "zh"
	}
	dark := query.Call("get", "theme").String() == "dark"
	mygo.App.WhenReady(func() {
		moment := 0
		notify := func(index, height int) {
			// Only a public sample index and its height are shared with the embedding page.
			doc := js.Global().Get("document")
			doc.Get("documentElement").Get("dataset").Set("moment", index)
			doc.Get("documentElement").Get("dataset").Set("height", height)
			doc.Call("dispatchEvent", js.Global().Get("Event").New("checkinchange"))
		}
		win := mygo.NewWindow(mygo.WindowOptions{
			Title: "Re:Alma · Alma × EverOS", BackgroundColor: "light-dark(#ffffff, #202521)",
			Content: ui.View(checkins.Demo(lang, dark, &moment, notify)),
		})
		// The surrounding article can advance the same view by keyboard.
		js.Global().Set("selectCheckIn", js.FuncOf(func(_ js.Value, args []js.Value) any {
			if len(args) == 1 && args[0].Type() == js.TypeNumber {
				n := args[0].Int()
				if n >= 0 && n < 3 {
					win.Update(func() { moment = n })
				}
			}
			return nil
		}))
	})
	if err := mygo.App.Run(); err != nil {
		log.Println(err)
	}
}
