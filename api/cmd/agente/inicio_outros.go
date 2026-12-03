//go:build !windows && !darwin

package main

// Linux: sem bandeja (servidores); use argos-agente status
func garantirInicioBandeja() {}

func removerInicioBandeja() {}
