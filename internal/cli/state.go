package cli

import (
	"encoding/json"
	"net/url"
	"sort"
	"strconv"
)

type stateSession struct {
	ID        int     `json:"id"`
	State     string  `json:"state"`
	Title     *string `json:"title"`
	Directory string  `json:"directory"`
	Note      *string `json:"note"`
}

type stateTerminal struct {
	N    int    `json:"n"`
	Name string `json:"name"`
	Busy bool   `json:"busy"`
}

type stateGroup struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
	Pos  int    `json:"pos"`
}

type stateBody struct {
	Sessions  []stateSession             `json:"sessions"`
	Usage     json.RawMessage            `json:"usage"`
	Prefs     json.RawMessage            `json:"prefs"`
	Terminals map[string][]stateTerminal `json:"terminals"`
	Groups    []stateGroup               `json:"groups"`
	Ungrouped struct {
		Pos int `json:"pos"`
	} `json:"ungrouped"`
}

func (c *call) state() (*reply, *stateBody, error) {
	rep, err := c.send("GET", "/api/state", nil, nil)
	if err != nil {
		return nil, nil, err
	}
	var st stateBody
	if err := decode(rep, &st); err != nil {
		return nil, nil, err
	}
	return rep, &st, nil
}

func (s *stateBody) session(id int) (stateSession, bool) {
	for _, sess := range s.Sessions {
		if sess.ID == id {
			return sess, true
		}
	}
	return stateSession{}, false
}

func (s *stateBody) sectionsByPos() []stateGroup {
	all := append([]stateGroup{{ID: 0, Name: "Ungrouped", Pos: s.Ungrouped.Pos}}, s.Groups...)
	sort.SliceStable(all, func(i, j int) bool { return all[i].Pos < all[j].Pos })
	return all
}

func (c *call) sessionFromState(arg string) (*reply, stateSession, error) {
	id, err := number(arg, "session id")
	if err != nil {
		return nil, stateSession{}, err
	}
	rep, st, err := c.state()
	if err != nil {
		return nil, stateSession{}, err
	}
	sess, ok := st.session(id)
	if !ok {
		return nil, stateSession{}, refusedf("unknown session id")
	}
	return rep, sess, nil
}

func terminalKey(id int) string { return strconv.Itoa(id) }

func queryOf(key string, values ...string) url.Values {
	q := url.Values{}
	for _, v := range values {
		q.Add(key, v)
	}
	return q
}
