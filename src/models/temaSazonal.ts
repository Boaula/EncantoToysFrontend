import natalLogo from "../assets/LogoEncantoToys/natal/logo.png";
import natalTopo from "../assets/LogoEncantoToys/natal/topo.png";
import anoNovoLogo from "../assets/LogoEncantoToys/ano-novo/logo.png";
import anoNovoTopo from "../assets/LogoEncantoToys/ano-novo/topo.png";
import carnavalLogo from "../assets/LogoEncantoToys/carnaval/logo.png";
import carnavalTopo from "../assets/LogoEncantoToys/carnaval/topo.png";

const temas = {
  natal: { logo: natalLogo, topo: natalTopo, glow: "rgba(255, 190, 100, 0.42)" },
  anoNovo: { logo: anoNovoLogo, topo: anoNovoTopo, glow: "rgba(255, 215, 110, 0.42)" },
  carnaval: { logo: carnavalLogo, topo: carnavalTopo, glow: "rgba(220, 110, 255, 0.38)" },
};

const dataLoja = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Cuiaba",
  calendar: "gregory",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const DIA_MS = 86_400_000;

// Cálculo gregoriano da Páscoa. UTC é usado para comparar datas civis.
function domingoDePascoa(ano: number) {
  const seculo = Math.floor(ano / 100);
  const correcao = seculo - Math.floor(seculo / 4);
  const ciclo = ano % 19;
  const epacta =
    (15 + 19 * ciclo + correcao -
      Math.floor((seculo - Math.floor((seculo - 17) / 25)) / 3)) % 30;
  const lua = epacta - Math.floor((ciclo + 11 * epacta) / 319);
  const ajuste = (140004 - ano - Math.floor(ano / 4) + correcao - lua) % 7;
  const diaBase = 22 + lua + ajuste;
  const mes = 3 + Math.floor(diaBase / 32);
  const dia = 1 + ((diaBase - 1) % 31);

  return Date.UTC(ano, mes - 1, dia);
}

export function obterTemaSazonal(agora = new Date()) {
  const partes = dataLoja.formatToParts(agora);
  const ano = Number(partes.find((parte) => parte.type === "year")?.value);
  const mes = Number(partes.find((parte) => parte.type === "month")?.value);
  const dia = Number(partes.find((parte) => parte.type === "day")?.value);
  const mesDia = mes * 100 + dia;

  if (mesDia >= 1125 && mesDia <= 1225) return temas.natal;
  if (mesDia >= 1226 || mesDia <= 102) return temas.anoNovo;

  const dataAtual = Date.UTC(ano, mes - 1, dia);
  const diasAntesDaPascoa = (domingoDePascoa(ano) - dataAtual) / DIA_MS;

  return diasAntesDaPascoa >= 47 && diasAntesDaPascoa <= 50
    ? temas.carnaval
    : null;
}