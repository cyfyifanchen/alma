package api

import (
	"context"
	"net/http"

	"github.com/yetone/alma/desktop-native/internal/api/checkin"
)

type CheckInPreview = checkin.Preview

func (c *Client) PreviewCheckIn(ctx context.Context) (*CheckInPreview, error) {
	var reply CheckInPreview
	if err := c.do(ctx, http.MethodPost, "/api/everos/check-in/preview", struct{}{}, &reply); err != nil {
		return nil, err
	}
	return &reply, nil
}
