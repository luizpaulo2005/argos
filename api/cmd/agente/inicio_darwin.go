package main

import (
	"fmt"
	"log"
	"os"
	"os/exec"
)

const plistBandeja = "/Library/LaunchAgents/com.argos.bandeja.plist"

// garantirInicioBandeja abre a bandeja no login de todos os usuários
// (LaunchAgent) e já abre para quem está logado agora. Só nos binários com
// bandeja (compilados no Mac com cgo: pnpm build:agente:mac)
func garantirInicioBandeja() {
	if !temBandeja {
		return
	}
	executavel, err := os.Executable()
	if err != nil {
		return
	}

	conteudo := fmt.Sprintf(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>com.argos.bandeja</string>
	<key>ProgramArguments</key>
	<array>
		<string>%s</string>
		<string>bandeja</string>
	</array>
	<key>RunAtLoad</key>
	<true/>
	<key>ProcessType</key>
	<string>Interactive</string>
</dict>
</plist>
`, executavel)

	// já registrada: só regrava se mudou (o serviço chama isto a cada início)
	if atual, err := os.ReadFile(plistBandeja); err != nil || string(atual) != conteudo {
		if err := os.WriteFile(plistBandeja, []byte(conteudo), 0o644); err != nil {
			log.Printf("falha ao registrar a bandeja no login: %v", err)
			return
		}
	}

	// abre para quem está logado: bootstrap falha se já carregada (tudo bem) e o
	// kickstart sem -k só abre se o ícone tiver sido fechado
	if uid, _, ok := usuarioConsole(); ok {
		_ = exec.Command("launchctl", "bootstrap", "gui/"+uid, plistBandeja).Run()
		_ = exec.Command("launchctl", "kickstart", "gui/"+uid+"/com.argos.bandeja").Run()
	}
}

func removerInicioBandeja() {
	if uid, _, ok := usuarioConsole(); ok {
		_ = exec.Command("launchctl", "bootout", "gui/"+uid, plistBandeja).Run()
	}
	_ = os.Remove(plistBandeja)
}
