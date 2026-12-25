package app

import (
	"time"

	"github.com/egoist/mygo/ui"
	"github.com/yetone/alma/desktop-native/internal/api"
	"github.com/yetone/alma/desktop-native/internal/checkins"
	"github.com/yetone/alma/desktop-native/internal/theme"
)

func init() {
	settingsPages["checkins"] = (*App).settingsCheckIns
	settingsDefaults["memory.checkInPlansOnly"] = false
}

type checkInState struct {
	sample, loading bool
	moment          int
	sequence        int
	preview         *api.CheckInPreview
	until           time.Time
}

func (s *checkInState) clear() {
	s.sequence++
	s.loading = false
	s.preview = nil
}

func (a *App) readCheckIn(st *checkInState) {
	st.clear()
	st.loading = true
	sequence, client := st.sequence, a.client
	go func() {
		reply, err := client.PreviewCheckIn(a.ctx)
		a.update(func() {
			if st.sequence != sequence || st.sample || client != a.client {
				return
			}
			if err != nil || reply == nil || reply.Reason == "" {
				reply = &api.CheckInPreview{Reason: "unavailable"}
			}
			st.loading = false
			st.preview = reply
			st.until = time.Now().Add(time.Minute)
		})
	}()
}

func (a *App) settingsCheckIns(c *ui.Context, p *theme.Palette) {
	st := pageState[checkInState](&a.sw, "checkins")
	page := ui.Column(c.Key("checkins-page")).Gap(14)
	if g3Mounted(page) {
		st.clear()
	}
	if st.preview != nil {
		if left := time.Until(st.until); left <= 0 || !a.sw.on("memory.enabled") {
			st.clear()
		} else {
			c.After(left)
		}
	}
	page.Children(func() {
		hasExample := checkins.HasExample()
		if hasExample {
			ui.Row(c.Key("mode")).AlignItems(ui.Center).Gap(4).Children(func() {
				for i, key := range []string{"live", "example"} {
					chosen := st.sample == (i == 1)
					b := ui.ButtonBase(c.Key(key)).Label(checkins.Text(key)).Selected(chosen).Radius(8).Padding(7, 12)
					fg := p.MutedForeground
					if chosen || b.Hovered() {
						b.Background(p.Muted)
						fg = p.Foreground
					}
					if b.FocusVisible() {
						b.Border(1, p.Primary)
					}
					b.Children(func() { ui.Text(c, checkins.Text(key)).FontSize(13).FontWeight(550).TextColor(fg) })
					if b.Clicked() && !chosen {
						st.clear()
						st.sample = i == 1
						st.moment = 0
					}
				}
			})
		}
		if st.sample && hasExample {
			checkins.Example(c, p, &st.moment)
			return
		}
		key := "memory.checkInPlansOnly"
		on := a.sw.on(key)
		sCard(c.Key("policy"), p, func() {
			title := checkins.Text("plans")
			sRow(c, p, title, checkins.Text("plansDesc"), func() {
				if sSwitch(c, p, title, on) {
					a.sw.set(key, !on)
				}
			})
		})
		if !a.sw.on("memory.enabled") {
			sDesc(c, p, checkins.Text("disabled"), 0)
			return
		}
		if st.preview == nil {
			ui.Column(c.Key("start")).Gap(10).Padding(22).Radius(15).Background(p.Muted.Alpha(.48)).Children(func() {
				ui.Text(c, "Alma × EverOS").FontSize(12).FontWeight(600).TextColor(checkins.Green(p))
				ui.Text(c, checkins.Text("intro")).FontSize(22).FontWeight(610).TextColor(p.Foreground)
				ui.Text(c, checkins.Text("hint")).FontSize(13).LineHeight(1.45).TextColor(p.MutedForeground)
			})
		} else {
			checkins.Live(c, p, st.preview, on)
		}
		ui.Row(c.Key("actions")).Gap(8).AlignItems(ui.Center).Children(func() {
			label := "preview"
			if st.loading {
				label = "checking"
			} else if st.preview != nil {
				label = "again"
			}
			if sButtonIcon(c.Key("refresh"), p, btnPrimary, nil, st.loading, checkins.Text(label), st.loading).Clicked() && !st.loading {
				a.readCheckIn(st)
			}
			if st.preview != nil && sButton(c.Key("clear"), p, btnGhost, checkins.Text("clear"), false).Clicked() {
				st.clear()
			}
		})
	})
}
