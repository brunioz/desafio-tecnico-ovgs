import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { SalesOrder } from '../api/types';
import { Panel } from '../components/Panel';

const initialSchedule = {
  orderId: '',
  deliveryDate: '',
  windowStart: '',
  windowEnd: '',
  confirmed: false,
};

export function SchedulingModule() {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [form, setForm] = useState(initialSchedule);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadOrders() {
    setLoading(true);
    setError('');

    try {
      const orderData = await api.get<SalesOrder[]>('/sales-orders');
      setOrders(orderData);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao carregar agendamentos.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOrders();
  }, []);

  async function submitSchedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.orderId) {
      setError('Selecione uma Ordem de Venda.');
      return;
    }

    if (!form.deliveryDate || !form.windowStart || !form.windowEnd) {
      setError('Preencha data de entrega e janela de atendimento.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      await api.patch(`/sales-orders/${form.orderId}/schedule`, {
        deliveryDate: form.deliveryDate,
        windowStart: form.windowStart,
        windowEnd: form.windowEnd,
        confirmed: form.confirmed,
      });
      setSuccess(form.confirmed ? 'Agendamento confirmado com sucesso.' : 'Agendamento salvo com sucesso.');
      setForm(initialSchedule);
      await loadOrders();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao registrar agendamento.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="two-columns">
      <Panel title="Central de Agendamento" description="Permite definir data de entrega, janela de atendimento, confirmacao e reagendamento.">
        <form className="stack" onSubmit={submitSchedule}>
          <div className="form-grid">
            <label>
              Ordem de Venda
              <select required value={form.orderId} onChange={(event) => setForm((current) => ({ ...current, orderId: event.target.value }))} disabled={loading}>
                <option value="">Selecione</option>
                {orders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.code} - {order.client.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Data de entrega
              <input type="date" required value={form.deliveryDate} onChange={(event) => setForm((current) => ({ ...current, deliveryDate: event.target.value }))} disabled={loading} />
            </label>

            <label>
              Inicio da janela
              <input type="time" required value={form.windowStart} onChange={(event) => setForm((current) => ({ ...current, windowStart: event.target.value }))} disabled={loading} />
            </label>

            <label>
              Fim da janela
              <input type="time" required value={form.windowEnd} onChange={(event) => setForm((current) => ({ ...current, windowEnd: event.target.value }))} disabled={loading} />
            </label>
          </div>

          <label className="checkbox-row">
            <input type="checkbox" checked={form.confirmed} onChange={(event) => setForm((current) => ({ ...current, confirmed: event.target.checked }))} disabled={loading} />
            Confirmar agendamento
          </label>

          {error ? <div className="message error">{error}</div> : null}
          {success ? <div className="message success">{success}</div> : null}

          <button className="primary" type="submit" disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar agendamento'}
          </button>
        </form>
      </Panel>

      <Panel title="Agenda Atual" description="Visao consolidada dos agendamentos existentes e das OVs ainda nao agendadas.">
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>OV</th>
                <th>Status</th>
                <th>Entrega</th>
                <th>Janela</th>
                <th>Confirmado</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.code}</td>
                  <td>{order.status}</td>
                  <td>{order.schedule ? new Date(order.schedule.deliveryDate).toLocaleDateString('pt-BR') : 'Nao agendada'}</td>
                  <td>{order.schedule ? `${order.schedule.windowStart} - ${order.schedule.windowEnd}` : '-'}</td>
                  <td>{order.schedule?.confirmedAt ? 'Sim' : 'Nao'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
