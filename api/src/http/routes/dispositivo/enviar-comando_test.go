package dispositivo

import "testing"

func TestVersaoAtende(t *testing.T) {
	casos := []struct {
		versao   string
		esperado bool
	}{
		{"0.5.0", true},
		{"0.10.0", true}, // comparação de texto erraria este
		{"1.0.0", true},
		{"0.4.0", false},
		{"0.3.9", false},
		{"", false},
	}
	for _, caso := range casos {
		if obtido := versaoAtende(caso.versao, "0.5.0"); obtido != caso.esperado {
			t.Errorf("versaoAtende(%q) = %v", caso.versao, obtido)
		}
	}
}
