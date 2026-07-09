import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { Client, SalesOrder, TransportType } from '../api/types';
import { Panel } from '../components/Panel';

export function MonitoringModule() {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [transportTypes, setTransportTypes] = useState<TransportType[]>([]);
  const [filters, setFilters] = useState({ status: '', clientId: '', transportTypeId: '', date: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) {
        params.append(key, value);
      }
    });

    const serialized = params.toString();
    return serialized ? `?${serialized}` : '';
  }, [filters]);

  async function loadData() {
    setLoading(true);
    setError('');

    try {
      const [orderData, clientData, transportData] = await Promise.all([
        api.get<SalesOrder[]>(`/sales-orders/monitoring${queryString}`),
        api.get<Client[]>('/clients'),
        api.get<TransportType[]>('/transport-types'),
      ]);
      setOrders(orderData);
      setClients(clientData);
      setTransportTypes(transportData);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao carregar monitoramento.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    const interval = window.setInterval(() => void loadData(), 10000);
    return () => window.clearInterval(interval);
  }, [queryString]);

  return (
    <Panel title="Monitoramento Operacional" description="Consulta em tempo quase real com filtros por status, cliente, transporte e data.">
      <div className="form-grid">
        <label>
          Status
          <select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
            <option value="">Todos</option>
            <option value="CRIADA">CRIADA</option>
            <option value="PLANEJADA">PLANEJADA</option>
            <option value="AGENDADA">AGENDADA</option>
            <option value="EM_TRANSPORTE">EM_TRANSPORTE</option>
            <option value="ENTREGUE">ENTREGUE</option>
          </select>
        </label>

        <label>
          Cliente
          <select value={filters.clientId} onChange={(event) => setFilters((current) => ({ ...current, clientId: event.target.value }))}>
            <option value="">Todos</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Tipo de transporte
          <select value={filters.transportTypeId} onChange={(event) => setFilters((current) => ({ ...current, transportTypeId: event.target.value }))}>
            <option value="">Todos</option>
            {transportTypes.map((transportType) => (
              <option key={transportType.id} value={transportType.id}>
                {transportType.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Data de entrega
          <input type="date" value={filters.date} onChange={(event) => setFilters((current) => ({ ...current, date: event.target.value }))} />
        </label>
      </div>

      {loading ? <div className="message success">Atualizando monitoramento...</div> : null}
      {error ? <div className="message error">{error}</div> : null}

      <div className="cards-grid">
        <div className="status-card">
          <h3>Total de OVs</h3>
          <strong>{orders.length}</strong>
        </div>
        <div className="status-card">
          <h3>Em Transporte</h3>
          <strong>{orders.filter((order) => order.status === 'EM_TRANSPORTE').length}</strong>
        </div>
        <div className="status-card">
          <h3>Entregues</h3>
          <strong>{orders.filter((order) => order.status === 'ENTREGUE').length}</strong>
        </div>
      </div>

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Codigo</th>
              <th>Cliente</th>
              <th>Status</th>
              <th>Transporte</th>
              <th>Entrega</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>{order.code}</td>
                <td>{order.client.name}</td>
                <td>{order.status}</td>
                <td>{order.transportType.name}</td>
                <td>{order.schedule ? new Date(order.schedule.deliveryDate).toLocaleDateString('pt-BR') : 'Nao agendada'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
