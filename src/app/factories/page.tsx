import { ListaDeFactories } from "@/components/Factories";
import { t } from "@/lib/idioma";

export default function Page() {
  return (
    <main>
      <h1>{t("Factories")}</h1>
      <ListaDeFactories />
    </main>
  );
}
