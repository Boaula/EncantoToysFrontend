import { invoke } from "@tauri-apps/api/core";
import { openPath } from "@tauri-apps/plugin-opener";
import { toast } from "sonner";

export function executandoNoTauri(): boolean {
  return "__TAURI_INTERNALS__" in window || "__TAURI__" in window;
}

export async function baixarDocumento(
  conteudo: Blob,
  nome: string,
): Promise<void> {
  if (executandoNoTauri()) {
    if (conteudo.size === 0 || conteudo.size > 40 * 1024 * 1024) {
      throw new Error("Arquivo vazio ou maior que 40 MB.");
    }

    const bytes = new Uint8Array(await conteudo.arrayBuffer());
    const caminho = await invoke<string>("salvar_documento", {
      nome,
      conteudo: Array.from(bytes),
    });

    toast.success("Download concluído", {
      description: caminho.split(/[\\/]/).pop() || nome,
      duration: 15_000,
      action: {
        label: "Abrir arquivo",
        onClick: () => {
          void openPath(caminho).catch(() => {
            toast.error("Não foi possível abrir o arquivo.", {
              description: caminho,
            });
          });
        },
      },
    });

    return;
  }

  const endereco = URL.createObjectURL(conteudo);
  const link = document.createElement("a");
  link.href = endereco;
  link.download = nome;
  document.body.appendChild(link);

  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
  }
}