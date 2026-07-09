import { useMemo, useState } from 'react';
import { MasterDataModule } from './modules/MasterDataModule';
import { MonitoringModule } from './modules/MonitoringModule';
import { OrdersModule } from './modules/OrdersModule';
import { SchedulingModule } from './modules/SchedulingModule';

const tabs = [
  { key: 'orders', label: 'Ordens de Venda' },
  { key: 'monitoring', label: 'Monitoramento' },
  { key: 'scheduling', label: 'Agendamento' },
  { key: 'master-data', label: 'Cadastros Basicos' },
] as const;

type TabKey = (typeof tabs)[number]['key'];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('orders');

  const content = useMemo(() => {
    switch (activeTab) {
      case 'orders':
        return <OrdersModule />;
      case 'monitoring':
        return <MonitoringModule />;
      case 'scheduling':
        return <SchedulingModule />;
      case 'master-data':
        return <MasterDataModule />;
      default:
        return null;
    }
  }, [activeTab]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>OVGS</h1>
          <p>Sistema de Gestao do ciclo de vida de Ordens de Venda.</p>
        </div>
        <span className="badge">Integrado com API NestJS</span>
      </header>

      <nav className="tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={activeTab === tab.key ? 'tab active' : 'tab'}
            onClick={() => setActiveTab(tab.key)}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main>{content}</main>
    </div>
  );
}
