//go:build windows || (darwin && cgo)

package main

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/color"
	"image/png"
	"math"
	"runtime"
)

const tamanhoIcone = 32

var (
	corOk   = color.RGBA{R: 22, G: 163, B: 74, A: 255} // verde: comunicando
	corErro = color.RGBA{R: 220, G: 38, B: 38, A: 255} // vermelho: parado ou sem contato
)

// icone desenha o "olho" do Argos (anel + pupila) em código: sem arquivo de
// imagem para empacotar. PNG no Mac, ICO no Windows
func icone(ok bool) []byte {
	cor := corErro
	if ok {
		cor = corOk
	}

	imagem := image.NewRGBA(image.Rect(0, 0, tamanhoIcone, tamanhoIcone))
	centro := float64(tamanhoIcone-1) / 2
	for y := range tamanhoIcone {
		for x := range tamanhoIcone {
			distancia := math.Hypot(float64(x)-centro, float64(y)-centro)
			if (distancia >= 11 && distancia <= 15) || distancia <= 6 {
				imagem.Set(x, y, cor)
			}
		}
	}

	var conteudo bytes.Buffer
	_ = png.Encode(&conteudo, imagem)
	if runtime.GOOS == "windows" {
		return icoComPng(conteudo.Bytes())
	}
	return conteudo.Bytes()
}

// icoComPng monta um .ico com uma única imagem PNG dentro (Windows Vista+)
func icoComPng(imagemPng []byte) []byte {
	var ico bytes.Buffer
	// cabeçalho: reservado, tipo 1 (ícone), 1 imagem
	_ = binary.Write(&ico, binary.LittleEndian, []uint16{0, 1, 1})
	// entrada: largura, altura, paleta, reservado, planos, bits, tamanho, início (6 + 16)
	ico.Write([]byte{tamanhoIcone, tamanhoIcone, 0, 0})
	_ = binary.Write(&ico, binary.LittleEndian, []uint16{1, 32})
	_ = binary.Write(&ico, binary.LittleEndian, []uint32{uint32(len(imagemPng)), 22})
	ico.Write(imagemPng)
	return ico.Bytes()
}
