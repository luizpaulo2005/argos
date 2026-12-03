//go:build windows || (darwin && cgo)

package main

import (
	"bytes"
	"encoding/binary"
	"image/png"
	"runtime"
	"testing"
)

func TestIcoComPng(t *testing.T) {
	// no Windows o ícone já sai como ICO; no Mac, PNG
	if runtime.GOOS != "windows" {
		if _, err := png.Decode(bytes.NewReader(icone(true))); err != nil {
			t.Fatalf("ícone deveria ser PNG válido: %v", err)
		}
	}

	ico := icoComPng([]byte("png"))
	var cabecalho [3]uint16
	_ = binary.Read(bytes.NewReader(ico[:6]), binary.LittleEndian, &cabecalho)
	if cabecalho != [3]uint16{0, 1, 1} {
		t.Errorf("cabeçalho ICO errado: %v", cabecalho)
	}
	tamanho := binary.LittleEndian.Uint32(ico[14:18])
	inicio := binary.LittleEndian.Uint32(ico[18:22])
	if tamanho != 3 || inicio != 22 || string(ico[22:]) != "png" {
		t.Errorf("entrada ICO errada: tamanho %d, início %d", tamanho, inicio)
	}
}
