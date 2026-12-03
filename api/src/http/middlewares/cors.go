package middlewares

import (
	"net/http"
	"slices"
)

// Cors libera o web (WEB_URL + ALLOWED_ORIGINS) a chamar a api com cookie
func Cors(origens []string, proximo http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Origin")

		origem := r.Header.Get("Origin")
		if slices.Contains(origens, origem) {
			w.Header().Set("Access-Control-Allow-Origin", origem)
			w.Header().Set("Access-Control-Allow-Credentials", "true")

			if r.Method == http.MethodOptions {
				w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE")
				w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}

		proximo.ServeHTTP(w, r)
	})
}
