import { useState } from "react";
import { useTranslation } from "react-i18next";
import BillsScreen from "./screens/BillsScreen";
import RulesScreen from "./screens/RulesScreen";

export default function App() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<"bills" | "rules">("bills");
  return (
    <>
      <header className="app-header">
        <h1>{t("app.title")}</h1>
        <nav>
          {(["bills", "rules"] as const).map((k) => (
            <button key={k} aria-current={tab === k} onClick={() => setTab(k)}>
              {t(`nav.${k}`)}
            </button>
          ))}
        </nav>
      </header>
      <main>{tab === "bills" ? <BillsScreen /> : <RulesScreen />}</main>
    </>
  );
}
