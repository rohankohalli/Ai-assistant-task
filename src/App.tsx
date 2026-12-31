import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import BillsScreen from "./screens/BillsScreen";
import RulesScreen from "./screens/RulesScreen";

export default function App() {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<"bills" | "rules">("bills");

  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div>
            <h1 className="app-title">{t("app.title")}</h1>
            <p className="app-subtitle">{t("app.clinicName")}</p>
          </div>
          <nav className="app-nav" aria-label={t("nav.label")}>
            {(["bills", "rules"] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={`nav-tab ${tab === k ? "is-active" : ""}`}
                aria-current={tab === k ? "page" : undefined}
                onClick={() => setTab(k)}
              >
                {t(`nav.${k}`)}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void i18n.changeLanguage(i18n.language === "gu" ? "en" : "gu")}
            >
              {i18n.language === "gu" ? "English" : "ગુજરાતી"}
            </button>
          </nav>
        </div>
      </header>
      <main className="app-main">
        {tab === "bills" ? <BillsScreen /> : <RulesScreen />}
      </main>
    </div>
  );
}
