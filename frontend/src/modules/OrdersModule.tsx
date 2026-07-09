import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { Client, Item, SalesOrder, TransportType } from '../api/types';
import { Panel } from '../components/Panel';

const statusFlow = ['CRIADA', 'PLANEJADA', 'AGENDADA', 'EM_TRANSPORTE', 'ENTREGUE'] as const;

interface OrderFormState {
  clientId: string;
  transportTypeId: string;
  items: Array<{ itemId: string; quantity: number }>;
}

const initialForm: OrderFormState = {
  clientId: '',
  transportTypeId: '',
  items: [{ itemId: '', quantity: 1 }],
};

export function OrdersModule() {
  const [clients, setClients] = useState<Client[]>([]);
  const [transportTypes, setTransportTypes] = useState<TransportType[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<SalesOrder | null>(null);
  const [form, setForm] = useState<OrderFormState>(initialForm);
  const [loadingData, setLoadingData] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const busy = loadingData || submitting;

  const authorizedTransportTypes = useMemo(() => {
    const client = clients.find((entry) => entry.id === form.clientId);
    return client?.authorizedTransportTypes?.map((entry) => entry.transportType) ?? transportTypes;
  }, [clients, form.clientId, transportTypes]);

  function getNextStatus(currentStatus: SalesOrder['status']) {
    const currentIndex = statusFlow.indexOf(currentStatus);
    if (currentIndex < 0 || currentIndex >= statusFlow.length - 1) {
      return null;
    }
    return statusFlow[currentIndex + 1];
  }

  function validateOrderForm(currentForm: OrderFormState) {
    if (!currentForm.clientId) {
      return 'Selecione um cliente.';
    }

    if (!currentForm.transportTypeId) {
      return 'Selecione um tipo de transporte.';
    }

    if (!currentForm.items.length) {
      return 'Informe ao menos um item.';
    }

    for (const [index, row] of currentForm.items.entries()) {
      if (!row.itemId) {
        return `Selecione o item da linha ${index + 1}.`;
      }

      if (!Number.isFinite(row.quantity) || row.quantity < 1) {
        return `Informe uma quantidade valida (minimo 1) na linha ${index + 1}.`;
      }
    }

    return null;
  }

  async function loadData() {
    setLoadingData(true);
    setError('');

    try {
      const [clientData, transportData, itemData, orderData] = await Promise.all([
        api.get<Client[]>('/clients'),
        api.get<TransportType[]>('/transport-types'),
        api.get<Item[]>('/items'),
        api.get<SalesOrder[]>('/sales-orders'),
      ]);

      setClients(clientData);
      setTransportTypes(transportData);
      setItems(itemData);
      setOrders(orderData);
      if (selectedOrder) {
        const refreshed = orderData.find((entry) => entry.id === selectedOrder.id) ?? null;
        setSelectedOrder(refreshed);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao carregar dados.');
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  function updateItemRow(index: number, field: 'itemId' | 'quantity', value: string) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => {
        if (itemIndex !== index) {
          return item;
        }

        return {
          ...item,
          [field]: field === 'quantity' ? Number(value) : value,
        };
      }),
    }));
  }

  async function createOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateOrderForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      await api.post<SalesOrder>('/sales-orders', form);
      setForm(initialForm);
      setSuccess('Ordem de Venda criada com sucesso.');
      await loadData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao criar Ordem de Venda.');
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(orderId: string, status: string) {
    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      await api.patch(`/sales-orders/${orderId}/status`, { status });
      setSuccess('Status atualizado com sucesso.');
      await loadData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao atualizar status.');
    } finally {
      setSubmitting(false);
    }
  }

  async function changeTransportType(orderId: string, transportTypeId: string) {
    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      await api.patch(`/sales-orders/${orderId}/transport-type`, { transportTypeId });
      setSuccess('Transporte alterado com sucesso.');
      await loadData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao alterar transporte.');
    } finally {
      setSubmitting(false);
    }
  }

  async function showDetails(orderId: string) {
    setLoadingData(true);
    setError('');

    try {
      const details = await api.get<SalesOrder>(`/sales-orders/${orderId}`);
      setSelectedOrder(details);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao consultar detalhes.');
    } finally {
      setLoadingData(false);
    }
  }

  return (
    <div className="two-columns">
      <div className="stack">
        <Panel title="Criar Ordem de Venda" description="A OV so pode ser criada com um transporte previamente autorizado para o cliente.">
          <form className="stack" onSubmit={createOrder}>
            <div className="form-grid">
              <label>
                Cliente
                <select
                  required
                  value={form.clientId}
                  onChange={(event) => setForm((current) => ({ ...current, clientId: event.target.value, transportTypeId: '' }))}
                  disabled={busy}
                >
                  <option value="">Selecione</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.code} - {client.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Tipo de transporte
                <select required value={form.transportTypeId} onChange={(event) => setForm((current) => ({ ...current, transportTypeId: event.target.value }))} disabled={busy}>
                  <option value="">Selecione</option>
                  {authorizedTransportTypes.map((transportType) => (
                    <option key={transportType.id} value={transportType.id}>
                      {transportType.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="list">
              {form.items.map((row, index) => (
                <div className="form-grid" key={`${index}-${row.itemId}`}>
                  <label>
                    Item
                    <select required value={row.itemId} onChange={(event) => updateItemRow(index, 'itemId', event.target.value)} disabled={busy}>
                      <option value="">Selecione</option>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.sku} - {item.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Quantidade
                    <input type="number" min={1} required value={row.quantity} onChange={(event) => updateItemRow(index, 'quantity', event.target.value)} disabled={busy} />
                  </label>
                </div>
              ))}
            </div>

            <div className="inline-actions">
              <button
                className="secondary"
                type="button"
                onClick={() => setForm((current) => ({ ...current, items: [...current.items, { itemId: '', quantity: 1 }] }))}
                disabled={busy}
              >
                Adicionar item
              </button>
              <button className="primary" type="submit" disabled={busy}>
                {submitting ? 'Salvando...' : 'Criar OV'}
              </button>
            </div>
          </form>
        </Panel>

        <Panel title="Consulta de OVs" description="Consulta resumida e atualizacao de status e transporte conforme regras do fluxo.">
          {error ? <div className="message error">{error}</div> : null}
          {success ? <div className="message success">{success}</div> : null}

          <div className="table-card">
            <table>
              <thead>
                <tr>
                  <th>Codigo</th>
                  <th>Cliente</th>
                  <th>Status</th>
                  <th>Transporte</th>
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>{order.code}</td>
                    <td>{order.client.name}</td>
                    <td>
                      <span className="status-chip">{order.status}</span>
                    </td>
                    <td>{order.transportType.name}</td>
                    <td>
                      <div className="inline-actions">
                        <button className="secondary" type="button" onClick={() => void showDetails(order.id)}>
                          Detalhes
                        </button>
                        <select
                          defaultValue=""
                          onChange={(event) => event.target.value && void updateStatus(order.id, event.target.value)}
                          disabled={busy || !getNextStatus(order.status)}
                        >
                          <option value="">Atualizar status</option>
                          {getNextStatus(order.status) ? (
                            <option value={getNextStatus(order.status) ?? ''}>{getNextStatus(order.status)}</option>
                          ) : null}
                        </select>
                        <select value={order.transportTypeId} onChange={(event) => void changeTransportType(order.id, event.target.value)} disabled={busy}>
                          {(
                            clients
                              .find((client) => client.id === order.clientId)
                              ?.authorizedTransportTypes?.map((entry) => entry.transportType) ?? transportTypes
                          )
                            .filter((transportType, index, list) => list.findIndex((entry) => entry.id === transportType.id) === index)
                            .map((transportType) => (
                              <option key={transportType.id} value={transportType.id}>
                                {transportType.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel title="Detalhes da Ordem" description="Consulta detalhada da OV selecionada.">
        {selectedOrder ? (
          <div className="stack">
            <div className="status-card">
              <h3>{selectedOrder.code}</h3>
              <p className="muted">Cliente: {selectedOrder.client.name}</p>
              <p className="muted">Status: {selectedOrder.status}</p>
              <p className="muted">Transporte: {selectedOrder.transportType.name}</p>
            </div>

            <div className="table-card">
              <h3>Itens</h3>
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Nome</th>
                    <th>Quantidade</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((item) => (
                    <tr key={item.itemId}>
                      <td>{item.item.sku}</td>
                      <td>{item.item.name}</td>
                      <td>{item.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="status-card">
              <h3>Agendamento</h3>
              {selectedOrder.schedule ? (
                <>
                  <p className="muted">Data: {new Date(selectedOrder.schedule.deliveryDate).toLocaleDateString('pt-BR')}</p>
                  <p className="muted">
                    Janela: {selectedOrder.schedule.windowStart} - {selectedOrder.schedule.windowEnd}
                  </p>
                  <p className="muted">Confirmado: {selectedOrder.schedule.confirmedAt ? 'Sim' : 'Nao'}</p>
                </>
              ) : (
                <p className="muted">Nenhum agendamento registrado.</p>
              )}
            </div>
          </div>
        ) : (
          <p className="muted">Selecione uma OV para visualizar os detalhes.</p>
        )}
      </Panel>
    </div>
  );
}
