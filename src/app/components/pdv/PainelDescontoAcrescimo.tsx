import { TipoAjuste } from "../../../models/VendaCheckout";

interface Props {
  descontoVal: number;
  descontoTipo: TipoAjuste;
  acrescimoVal: number;
  acrescimoTipo: TipoAjuste;
  onDescontoChange: (val: number, tipo: TipoAjuste) => void;
  onAcrescimoChange: (val: number, tipo: TipoAjuste) => void;
}

export function PainelDescontoAcrescimo({
  descontoVal,
  descontoTipo,
  acrescimoVal,
  acrescimoTipo,
  onDescontoChange,
  onAcrescimoChange,
}: Props) {
  return (
    <div className="grid grid-cols-1 gap-2 rounded-lg bg-muted/40 p-3 sm:grid-cols-2">
      {/* PAINEL DE DESCONTO */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          🏷️ Desconto
        </label>
        <div className="flex gap-2">
          <input
            type="number"
            min="0"
            step="0.01"
            value={descontoVal || ""}
            onChange={(e) => onDescontoChange(Number(e.target.value), descontoTipo)}
            placeholder="0.00"
            className="w-full h-10 px-3 border-2 border-slate-200 rounded-xl font-mono text-sm focus:border-rose-400 outline-none font-bold"
          />
          <button
            type="button"
            onClick={() => onDescontoChange(descontoVal, descontoTipo === "R$" ? "%" : "R$")}
            className="rounded-md border border-border/40 bg-card px-3 text-sm hover:bg-muted"
          >
            {descontoTipo}
          </button>
        </div>
      </div>

      {/* PAINEL DE ACRÉSCIMO */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-muted-foreground">
          📈 Acréscimo
        </label>
        <div className="flex gap-2">
          <input
            type="number"
            min="0"
            step="0.01"
            value={acrescimoVal || ""}
            onChange={(e) => onAcrescimoChange(Number(e.target.value), acrescimoTipo)}
            placeholder="0.00"
            className="h-9 w-full min-w-0 rounded-md border border-border/40 bg-input-background px-2 text-sm focus-visible:outline-ring"
          />
          <button
            type="button"
            onClick={() => onAcrescimoChange(acrescimoVal, acrescimoTipo === "R$" ? "%" : "R$")}
            className="rounded-md border border-border/40 bg-card px-3 text-sm hover:bg-muted"
          >
            {acrescimoTipo}
          </button>
        </div>
      </div>
    </div>
  );
}