import {
  CAPA_MAX_BYTES,
  calcularDimensoesSaidaCapa,
  calcularRecorteCapa,
  type FocoCapa,
} from "./evento-editor.data";

const QUALIDADES = [0.9, 0.82, 0.74, 0.66, 0.58, 0.5];

function gerarBlob(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", qualidade));
}

function nomeSaida(nomeOriginal: string): string {
  const base = nomeOriginal.replace(/\.[^.]+$/, "") || "capa";
  return `${base}.jpg`;
}

export async function carregarImagem(url: string): Promise<HTMLImageElement | null> {
  const imagem = new window.Image();
  imagem.src = url;
  try {
    await imagem.decode();
  } catch {
    return null;
  }
  return imagem.naturalWidth > 0 && imagem.naturalHeight > 0 ? imagem : null;
}

export async function gerarCapa(imagem: HTMLImageElement, foco: FocoCapa, nomeOriginal: string): Promise<File | null> {
  const recorte = calcularRecorteCapa(imagem.naturalWidth, imagem.naturalHeight, foco);
  let { largura, altura } = calcularDimensoesSaidaCapa(recorte.largura);
  const canvas = document.createElement("canvas");
  const contexto = canvas.getContext("2d");
  if (!contexto) return null;

  while (largura >= 320) {
    canvas.width = largura;
    canvas.height = altura;
    contexto.fillStyle = "#ffffff";
    contexto.fillRect(0, 0, largura, altura);
    contexto.imageSmoothingQuality = "high";
    contexto.drawImage(imagem, recorte.sx, recorte.sy, recorte.largura, recorte.altura, 0, 0, largura, altura);

    for (const qualidade of QUALIDADES) {
      const blob = await gerarBlob(canvas, qualidade);
      if (blob && blob.size <= CAPA_MAX_BYTES) {
        return new File([blob], nomeSaida(nomeOriginal), { type: "image/jpeg" });
      }
    }

    largura = Math.round(largura * 0.8);
    altura = Math.round(altura * 0.8);
  }
  return null;
}
