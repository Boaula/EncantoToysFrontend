import { useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button } from "../components/ui/button";
import { pdvService, fiscalService } from "../../services/api";
import { formatarPagamentosCupom, type DadosVenda,} from "../../services/printerService";
import { validarCPF } from "../../services/validators";

import { invoke } from "@tauri-apps/api/core";
import { VendaCheckout, TipoAjuste } from "../../models/VendaCheckout";
import { PainelDescontoAcrescimo } from "../components/pdv/PainelDescontoAcrescimo";
import { CampoCpf } from "../components/pdv/CampoCpf";
import { ModalDanfePdf } from "../components/pdv/ModalDanfePdf";

import { toast } from "sonner";
import {
    baixarDocumento,
    executandoNoTauri,
  } from "../../services/downloadDocumento";

import { PainelPagamentos } from "../components/pdv/PainelPagamentos";
import {
  normalizarFormaPagamento,
  prepararPagamentos,
  totalEmCentavos,
  type PagamentoFormulario,
} from "../../services/pagamentosVenda";
import type { PagamentoVendaPayload } from "../../services/api";

export function CheckoutPDV() {
  const location = useLocation();
  const navigate = useNavigate();

  // Dados recebidos via Navegação
  const stateData = location.state || {};
  const paymentMethod = stateData.paymentMethod || stateData.formaPagamento || "DINHEIRO";
  const pagamentoEmDinheiro =
    normalizarFormaPagamento(String(paymentMethod)) === "DINHEIRO";

  const [ajustandoTotal, setAjustandoTotal] = useState(pagamentoEmDinheiro);  
  const operadorAtual = localStorage.getItem("@EncantoToys:username") || "Caixa 01";
  const valorPago = stateData.valorPago || 0;
  const troco = stateData.troco || 0;

  // 🟢 Instância da Classe Orientada a Objetos para Gestão dos Itens e Valores
  const venda = useMemo(() => new VendaCheckout(stateData.cart || stateData.carrinho || []), [stateData]);

const [pagamentos, setPagamentos] = useState<PagamentoFormulario[]>(
  () => {
    const iniciais: PagamentoFormulario[] | undefined =
      stateData.pagamentosIniciais;

    if (Array.isArray(iniciais) && iniciais.length > 0) {
      return iniciais.map((pagamento) => ({ ...pagamento }));
    }

    const forma = normalizarFormaPagamento(String(paymentMethod));

    return [
      {
        id: "pagamento-inicial",
        forma,
        valor: "",
        recebido:
          forma === "DINHEIRO" &&
          Number.isFinite(Number(valorPago)) &&
          Number(valorPago) > 0
            ? Number(valorPago).toFixed(2)
            : "",
      },
    ];
  },
);

  // Estados de Desconto e Acréscimo
  const [descontoVal, setDescontoVal] = useState(0);
  const [descontoTipo, setDescontoTipo] = useState<TipoAjuste>("R$");
  const [acrescimoVal, setAcrescimoVal] = useState(0);
  const [acrescimoTipo, setAcrescimoTipo] = useState<TipoAjuste>("R$");

  // Estados de Interface e Processamento
  const [cpfCliente, setCpfCliente] = useState("");
  const [erroCpf, setErroCpf] = useState("");
  const [mostrarCpf, setMostrarCpf] = useState(false);
  const [salvandoVenda, setSalvandoVenda] = useState(false);
  const [imprimindo, setImprimindo] = useState(false);
  const [emitindoNfce, setEmitindoNfce] = useState(false);
  
  // Estados do Modal Pós-Venda
  const [modalAberto, setModalAberto] = useState(false);
  const [dadosVendaFinal, setDadosVendaFinal] = useState<DadosVenda | null>(null);
  const [vendaIdReal, setVendaIdReal] = useState<number | null>(null);
  const [urlDanfeModal, setUrlDanfeModal] = useState<string | null>(null);

  // Aplica alterações nos cálculos do modelo OO
  venda.setDesconto(descontoVal, descontoTipo);
  venda.setAcrescimo(acrescimoVal, acrescimoTipo);

  
  // --- HANDLERS DA APLICAÇÃO ---
  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (erroCpf) setErroCpf("");
    let value = e.target.value.replace(/\D/g, "").slice(0, 14);

    if (value.length <= 11) {
      value = value.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
    } else {
      value = value.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
    }
    setCpfCliente(value);
  };

  const validarDocumentoCliente = () => {
    setErroCpf("");
    if (cpfCliente.trim() === "") return true;

    const documento = cpfCliente.replace(/\D/g, "");

    if (documento.length === 11 && !validarCPF(documento)) {
      setErroCpf("CPF inválido. Verifique os números digitados.");
      return false;
    }

    if (documento.length !== 11 && documento.length !== 14) {
      setErroCpf("Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.");
      return false;
    }

    return true;
  };  

  const continuarParaPagamento = () => {
    if (!validarDocumentoCliente()) return;
    try {
      if (totalEmCentavos(venda.getTotalFinal()) === 0n) {
        alert("O total da venda deve ser maior que zero.");
        return;
      }

      setAjustandoTotal(false);
    } catch (erro) {
      alert(erro instanceof Error ? erro.message : "Confira o total da venda.");
    }
  };

const handleFinalizarVenda = async () => {
  if (salvandoVenda || modalAberto || vendaIdReal !== null) return;

  setErroCpf("");

  let pagamentosDaVenda: PagamentoVendaPayload[];

  try {
    pagamentosDaVenda = prepararPagamentos(
      venda.getTotalFinal(),
      pagamentos,
    );
  } catch (erro) {
    alert(
      erro instanceof Error
        ? erro.message
        : "Confira os pagamentos.",
    );
    return;
  }

    if (!validarDocumentoCliente()) {
      if (pagamentoEmDinheiro) setAjustandoTotal(true);
      return;
    }

    setSalvandoVenda(true);

    try {
      
      const caixaIdLocal = Number(localStorage.getItem("@EncantoToys:caixa_id")) || 1;
      const usuarioIdLocal = Number(localStorage.getItem("@EncantoToys:usuario_id"));

      if (!usuarioIdLocal) {
        throw new Error("Usuário logado não identificado. Faça login novamente.");
      }

      // 🟢 Payload unificado direto da classe de modelo
      const payloadVenda = venda.toPayloadCompleto(
        caixaIdLocal,
        usuarioIdLocal,
        String(paymentMethod),
        cpfCliente,
        pagamentosDaVenda,
      );

      // 🟢 AQUI: Adicionado "as any" para destravar a validação do TypeScript
      const resposta = await pdvService.registrarVenda({
        ...payloadVenda,
        cliente_id: stateData.clienteDaVenda?.id,
      });
      const idVendaReal = resposta.venda_id || resposta.id;

      setVendaIdReal(Number(idVendaReal));

      // 🟢 Dispara o evento exato com a estrutura que o CardHistoricoFlutuante lê
      window.dispatchEvent(
        new CustomEvent("venda-realizada", {
          detail: {
            venda: {
              total: venda.getTotalFinal(),
              qtdVendas: 1,
            },
          },
        })
      );

      setDadosVendaFinal({
        idVenda: idVendaReal.toString(),
        data: new Date().toLocaleString("pt-BR", { timeZone: "America/Cuiaba" }),
        operador: operadorAtual,
        itens: venda.getItens().map((i) => ({ nome: i.nome, qtd: i.quantidade, precoUnitario: i.precoUnitario })),
        total: venda.getTotalFinal(),
        formaPagamento: [
          ...new Set(
            pagamentosDaVenda.map((pagamento) => pagamento.forma_pagamento),
          ),
        ].join(" + "),
        pagamentos: resposta.pagamentos,
      });

      setModalAberto(true);
    } catch (error: any) {
      alert(`Erro ao finalizar venda:\n${error.message || "Erro de comunicação."}`);
    } finally {
      setSalvandoVenda(false);
    }
  };

  const handleImprimirCupom = async () => {
    if (!dadosVendaFinal) return;

    setImprimindo(true);

    try {
      const largura = 32;

      const centralizar = (texto: string) => {
        if (texto.length >= largura) return texto.slice(0, largura);
        const espacos = Math.floor((largura - texto.length) / 2);
        return " ".repeat(espacos) + texto;
      };

      const linha = "-".repeat(largura);

      const linhasItens = dadosVendaFinal.itens
        .map((item) => {
          const nome = item.nome.length > 20
            ? item.nome.slice(0, 20)
            : item.nome;

          const descricao = `${item.qtd}x ${nome}`;
          const valor = `R$ ${(item.qtd * item.precoUnitario)
            .toFixed(2)
            .replace(".", ",")}`;

          const espacos = Math.max(
            1,
            largura - descricao.length - valor.length
          );

          return `${descricao}${" ".repeat(espacos)}${valor}`;
        })
        .join("\n");

      const cupom = [
        centralizar("ENCANTO TOYS"),
        centralizar("LOJA DE BRINQUEDOS"),
        linha,
        `Venda: ${dadosVendaFinal.idVenda}`,
        `Data: ${dadosVendaFinal.data}`,
        `Operador: ${dadosVendaFinal.operador}`,
        linha,
        "ITENS",
        linhasItens,
        linha,
        `TOTAL: R$ ${dadosVendaFinal.total.toFixed(2).replace(".", ",")}`,
        ...formatarPagamentosCupom(dadosVendaFinal),
        linha,
        centralizar("Obrigado pela preferência!"),
        centralizar("Volte sempre!"),
        "",
        "",
        "",
      ].join("\n");

      await invoke<string>("imprimir_cupom", {
        conteudo: cupom,
      });

      alert("✅ Cupom impresso com sucesso!");

      setModalAberto(false);
      navigate("/pdv");
    } catch (error) {
      console.error("❌ Erro na impressão:", error);

      alert(`❌ Não foi possível imprimir o cupom.\n\n${String(error)}`);
    } finally {
      setImprimindo(false);
    }
  };  

  const handleEmitirNfce = async () => {
    if (!vendaIdReal) return;

    setEmitindoNfce(true);

    try {
      const resultado = await fiscalService.emitirNfce(
        vendaIdReal,
        cpfCliente.trim() || undefined
      );

      if (!resultado.sucesso || !resultado.caminho_danfe) {
        throw new Error(
          resultado.mensagem || "A SEFAZ não autorizou a nota fiscal."
        );
      }

      const BASE_FOCUS = "https://homologacao.focusnfe.com.br";

      const urlDanfePdf = resultado.caminho_danfe.startsWith("http")
        ? resultado.caminho_danfe
        : `${BASE_FOCUS}${resultado.caminho_danfe}`;

      setUrlDanfeModal(urlDanfePdf);

    } catch (err: any) {
      alert(
        `❌ Falha ao emitir NFC-e:\n\n${
          err.message || "Erro de comunicação com a SEFAZ."
        }`
      );
    } finally {
      setEmitindoNfce(false);
    }
  };

  const handleBaixarEConcluir = async () => {
    if (!urlDanfeModal || !vendaIdReal) return;

    if (executandoNoTauri()) {
      try {
        const arquivo = await fiscalService.baixarDanfe(vendaIdReal);
        await baixarDocumento(arquivo.conteudo, arquivo.nome);
      } catch (erro) {
        toast.error(
          erro instanceof Error ? erro.message : "Não foi possível salvar o DANFE.",
        );
        return;
      }
    } else {
      window.open(urlDanfeModal, "_blank", "noopener,noreferrer");
    }

    setUrlDanfeModal(null);
    setModalAberto(false);
    navigate("/pdv");
  };

  const formatarReais = (valor: number) =>
    valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const mostrarAjustes = !pagamentoEmDinheiro || ajustandoTotal;
  const campoCpfAberto = mostrarCpf || Boolean(erroCpf);
  const itens = venda.getItens();  

  return (
    <div className="min-h-screen bg-background px-3 py-4 text-foreground sm:px-6">
      <div className="mx-auto w-full max-w-xl overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 px-4 py-3">
          <h1 className="text-lg font-semibold">
            {ajustandoTotal ? "Ajustar total da venda" : "Confirmação de venda"}
          </h1>
          <span className="text-xs text-muted-foreground">{operadorAtual}</span>
        </header>

        <div className="space-y-3 p-4">
          <section className="rounded-lg bg-muted px-3 py-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-sm font-medium">Total a pagar</span>
              <strong className="text-2xl tabular-nums">
                {formatarReais(venda.getTotalFinal())}
              </strong>
            </div>
            {(venda.getValorCalculadoDesconto() > 0 ||
              venda.getValorCalculadoAcrescimo() > 0) && (
              <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                <span>Subtotal {formatarReais(venda.getSubtotal())}</span>
                {venda.getValorCalculadoDesconto() > 0 && (
                  <span>Desconto −{formatarReais(venda.getValorCalculadoDesconto())}</span>
                )}
                {venda.getValorCalculadoAcrescimo() > 0 && (
                  <span>Acréscimo +{formatarReais(venda.getValorCalculadoAcrescimo())}</span>
                )}
              </div>
            )}
          </section>

          {mostrarAjustes && (
            <PainelDescontoAcrescimo
              descontoVal={descontoVal}
              descontoTipo={descontoTipo}
              acrescimoVal={acrescimoVal}
              acrescimoTipo={acrescimoTipo}
              onDescontoChange={(valor, tipo) => {
                setDescontoVal(valor);
                setDescontoTipo(tipo);
              }}
              onAcrescimoChange={(valor, tipo) => {
                setAcrescimoVal(valor);
                setAcrescimoTipo(tipo);
              }}
            />
          )}

          {!ajustandoTotal && (
            <PainelPagamentos
              total={venda.getTotalFinal()}
              pagamentos={pagamentos}
              onChange={setPagamentos}
              disabled={salvandoVenda || modalAberto || vendaIdReal !== null}
            />
          )}

          {mostrarAjustes && (
            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={campoCpfAberto}
                aria-controls="documento-cliente"
                onClick={() => setMostrarCpf(!campoCpfAberto)}
                disabled={Boolean(erroCpf)}
              >
                {campoCpfAberto ? "Ocultar CPF" : cpfCliente ? "Editar CPF" : "+ CPF"}
              </Button>

              <div id="documento-cliente" hidden={!campoCpfAberto}>
                {campoCpfAberto && (
                  <CampoCpf
                    value={cpfCliente}
                    erro={erroCpf}
                    onChange={handleCpfChange}
                  />
                )}
              </div>
            </div>
          )}

          <details className="rounded-lg border border-border/40 px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium">
              Itens da venda ({itens.length})
            </summary>
            <ul className="mt-2 max-h-32 divide-y divide-border/30 overflow-y-auto">
              {itens.map((item, indice) => (
                <li key={`${item.id}-${indice}`} className="flex justify-between gap-3 py-1.5 text-sm">
                  <span>{item.quantidade}× {item.nome}</span>
                  <span className="shrink-0 tabular-nums">
                    {formatarReais(item.quantidade * item.precoUnitario)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-border/40 px-4 py-3">
          <Button
            type="button"
            variant="outline"
            disabled={salvandoVenda}
            onClick={() => {
              if (pagamentoEmDinheiro && !ajustandoTotal) {
                setAjustandoTotal(true);
              } else {
                navigate("/pdv");
              }
            }}
          >
            Voltar
          </Button>
          <Button
            type="button"
            disabled={salvandoVenda || itens.length === 0}
            onClick={ajustandoTotal ? continuarParaPagamento : handleFinalizarVenda}
          >
            {salvandoVenda
              ? "Gravando venda…"
              : ajustandoTotal
                ? "Continuar para o pagamento"
                : "Concluir e gravar venda"}
          </Button>
        </footer>
      </div>

      {/* MODAIS COMPONENTIZADOS */}
      {modalAberto && dadosVendaFinal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4 border-4 border-cyan-400">
            <h2 className="text-xl font-extrabold text-slate-900 text-center">Venda #{dadosVendaFinal.idVenda} Concluída!</h2>
            <div className="flex flex-col gap-2.5">
              <Button
                onClick={handleImprimirCupom}
                disabled={imprimindo}
                className="w-full bg-cyan-500 hover:bg-cyan-600 text-white font-black text-xs uppercase rounded-xl"
              >
                {imprimindo ? "🖨️ Imprimindo..." : "🖨️ Imprimir Cupom"}
              </Button>

              <Button
                onClick={handleEmitirNfce}
                disabled={emitindoNfce}
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs uppercase rounded-xl"
              >
                {emitindoNfce
                  ? "⚙️ Emitindo NFC-e..."
                  : "🧾 Emitir Nota Fiscal (NFC-e)"}
              </Button>

              <Button
                variant="outline"
                onClick={() => navigate("/pdv")}
                className="w-full text-emerald-700 border-2 border-emerald-300 rounded-xl"
              >
                🌱 Concluir sem Imprimir
              </Button>
            </div>
          </div>
        </div>
      )}

      <ModalDanfePdf url={urlDanfeModal} onConfirmarEFechar={handleBaixarEConcluir} />
    </div>
  );
}