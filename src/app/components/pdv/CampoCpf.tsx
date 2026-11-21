interface Props {
  value: string;
  erro: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function CampoCpf({ value, erro, onChange }: Props) {
  return (
    <div className="space-y-1.5 rounded-lg border border-border/40 bg-muted/40 p-3">
      <label
        htmlFor="cpf-cnpj-cliente"
        className="block text-sm font-medium text-muted-foreground"
      >
        CPF / CNPJ na nota fiscal (opcional)
      </label>

      <input
        id="cpf-cnpj-cliente"
        type="text"
        inputMode="numeric"
        placeholder="000.000.000-00"
        value={value}
        onChange={onChange}
        aria-invalid={Boolean(erro)}
        aria-describedby={erro ? "erro-cpf-cnpj" : undefined}
        className={`h-9 w-full rounded-md border bg-input-background px-3 text-sm focus-visible:outline-ring ${
          erro ? "border-destructive" : "border-border/40"
        }`}
      />

      {erro && (
        <p id="erro-cpf-cnpj" role="alert" className="text-xs text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}