package server

import (
	"bytes"
	"encoding/json"
	"slices"
	"strconv"
	"strings"
)

type NotificationEvents struct {
	Permission   bool `json:"permission"`
	TurnFinished bool `json:"turnFinished"`
	TurnFailed   bool `json:"turnFailed"`
	SessionEnded bool `json:"sessionEnded"`
	FiveHour     bool `json:"fiveHour"`
	SevenDay     bool `json:"sevenDay"`
	LimitReset   bool `json:"limitReset"`
	ClaudeUpdate bool `json:"claudeUpdated"`
}

type NotificationPrefs struct {
	Enabled    bool               `json:"enabled"`
	Channel    string             `json:"channel"`
	Sound      bool               `json:"sound"`
	FiveHourAt int                `json:"fiveHourAt"`
	SevenDayAt int                `json:"sevenDayAt"`
	Events     NotificationEvents `json:"events"`
}

const (
	notifyChannelAuto    = "auto"
	notifyChannelBrowser = "browser"
	notifyChannelInPage  = "inpage"
)

var notifyThresholds = []int{50, 75, 80, 90, 95, 100}

func defaultNotificationPrefs() NotificationPrefs {
	return NotificationPrefs{
		Enabled:    true,
		Channel:    notifyChannelAuto,
		Sound:      true,
		FiveHourAt: 80,
		SevenDayAt: 90,
		Events: NotificationEvents{
			Permission: true, TurnFailed: true, SessionEnded: true,
			FiveHour: true, SevenDay: true, ClaudeUpdate: true,
		},
	}
}

type notifyEventPref struct {
	name  string
	field func(*NotificationEvents) *bool
}

var notifyEventPrefs = []notifyEventPref{
	{eventPermission, func(e *NotificationEvents) *bool { return &e.Permission }},
	{eventTurnFinished, func(e *NotificationEvents) *bool { return &e.TurnFinished }},
	{eventTurnFailed, func(e *NotificationEvents) *bool { return &e.TurnFailed }},
	{eventSessionEnded, func(e *NotificationEvents) *bool { return &e.SessionEnded }},
	{eventFiveHour, func(e *NotificationEvents) *bool { return &e.FiveHour }},
	{eventSevenDay, func(e *NotificationEvents) *bool { return &e.SevenDay }},
	{eventLimitReset, func(e *NotificationEvents) *bool { return &e.LimitReset }},
	{eventClaudeUpdated, func(e *NotificationEvents) *bool { return &e.ClaudeUpdate }},
}

func (e *NotificationEvents) enabled(event string) bool {
	for _, p := range notifyEventPrefs {
		if p.name == event {
			return *p.field(e)
		}
	}
	return false
}

type notifyPrefField struct {
	path   string
	msg    string
	decode func(p *NotificationPrefs, raw json.RawMessage) bool
}

func boolField(path string, target func(*NotificationPrefs) *bool) notifyPrefField {
	return notifyPrefField{
		path: path,
		msg:  "notifications." + path + " must be a boolean",
		decode: func(p *NotificationPrefs, raw json.RawMessage) bool {
			var v bool
			if bytes.Equal(raw, []byte("null")) || json.Unmarshal(raw, &v) != nil {
				return false
			}
			*target(p) = v
			return true
		},
	}
}

func thresholdField(path string, target func(*NotificationPrefs) *int) notifyPrefField {
	names := make([]string, len(notifyThresholds))
	for i, t := range notifyThresholds {
		names[i] = strconv.Itoa(t)
	}
	return notifyPrefField{
		path: path,
		msg:  "notifications." + path + " must be one of " + strings.Join(names, ", "),
		decode: func(p *NotificationPrefs, raw json.RawMessage) bool {
			var v int
			if json.Unmarshal(raw, &v) != nil || !slices.Contains(notifyThresholds, v) {
				return false
			}
			*target(p) = v
			return true
		},
	}
}

func notifyPrefFields() []notifyPrefField {
	fields := []notifyPrefField{
		boolField("enabled", func(p *NotificationPrefs) *bool { return &p.Enabled }),
		{
			path: "channel",
			msg:  "notifications.channel must be one of auto, browser, inpage",
			decode: func(p *NotificationPrefs, raw json.RawMessage) bool {
				var v string
				if json.Unmarshal(raw, &v) != nil || !slices.Contains([]string{notifyChannelAuto, notifyChannelBrowser, notifyChannelInPage}, v) {
					return false
				}
				p.Channel = v
				return true
			},
		},
		boolField("sound", func(p *NotificationPrefs) *bool { return &p.Sound }),
		thresholdField("fiveHourAt", func(p *NotificationPrefs) *int { return &p.FiveHourAt }),
		thresholdField("sevenDayAt", func(p *NotificationPrefs) *int { return &p.SevenDayAt }),
	}
	for _, p := range notifyEventPrefs {
		field := p.field
		fields = append(fields, boolField("events."+p.name, func(n *NotificationPrefs) *bool { return field(&n.Events) }))
	}
	return fields
}

func rawAt(top map[string]json.RawMessage, path string) (raw json.RawMessage, ok, bad bool) {
	head, rest, nested := strings.Cut(path, ".")
	v, present := top[head]
	if !present {
		return nil, false, false
	}
	if !nested {
		return v, true, false
	}
	var inner map[string]json.RawMessage
	if json.Unmarshal(v, &inner) != nil || inner == nil {
		return nil, false, true
	}
	v, present = inner[rest]
	return v, present, false
}

func mergeNotificationPrefs(base NotificationPrefs, raw json.RawMessage, strict bool) (NotificationPrefs, string) {
	var top map[string]json.RawMessage
	if json.Unmarshal(raw, &top) != nil || top == nil {
		if strict {
			return base, "notifications must be an object"
		}
		return base, ""
	}
	cand := base
	for _, f := range notifyPrefFields() {
		v, ok, bad := rawAt(top, f.path)
		if bad && strict {
			return base, "notifications.events must be an object"
		}
		if !ok {
			continue
		}
		if f.decode(&cand, v) {
			continue
		}
		if strict {
			return base, f.msg
		}
	}
	return cand, ""
}
