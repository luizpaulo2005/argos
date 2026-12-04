package middlewares

import (
	"net/http"
	"slices"
)

// Seguranca põe os headers de proteção em toda resposta e recusa escrita vinda
// de outra origem (CSRF). Sem Origin passa: agentes e curl não mandam, e o
// navegador sempre manda em POST/PUT/PATCH/DELETE
func Seguranca(origens []string, proximo http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cabecalhos := w.Header()
		cabecalhos.Set("X-Content-Type-Options", "nosniff")
		cabecalhos.Set("X-Frame-Options", "DENY")
		cabecalhos.Set("Referrer-Policy", "no-referrer")

		leitura := r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions
		origem := r.Header.Get("Origin")
		if !leitura && origem != "" && !slices.Contains(origens, origem) {
			http.Error(w, "origem não permitida", http.StatusForbidden)
			return
		}

		proximo.ServeHTTP(w, r)
	})
}
