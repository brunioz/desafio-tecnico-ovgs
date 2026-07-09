import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Client, Item, TransportType } from '../api/types';
import { Panel } from '../components/Panel';

export function MasterDataModule() {
  const [clients, setClients] = useState<Client[]>([]);
  const [transportTypes, setTransportTypes] = useState<TransportType[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [clientForm, setClientForm] = useState({ code: '', name: '', authorizedTransportTypeIds: [] as string[] });
  const [transportForm, setTransportForm] = useState({ name: '', description: '' });
  const [itemForm, setItemForm] = useState({ sku: '', name: '', description: '' });
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editingTransportTypeId, setEditingTransportTypeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadData() {
    setLoading(true);
    setError('');

    try {
      const [clientData, transportData, itemData] = await Promise.all([
        api.get<Client[]>('/clients'),
        api.get<TransportType[]>('/transport-types'),
        api.get<Item[]>('/items'),
      ]);
      setClients(clientData);
      setTransportTypes(transportData);
      setItems(itemData);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao carregar cadastros.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  async function createClient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clientForm.code.trim() || !clientForm.name.trim()) {
      setError('Preencha codigo e nome do cliente.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (editingClientId) {
        await api.patch(`/clients/${editingClientId}`, clientForm);
      } else {
        await api.post('/clients', clientForm);
      }
      setClientForm({ code: '', name: '', authorizedTransportTypeIds: [] });
      setEditingClientId(null);
      setSuccess(editingClientId ? 'Cliente atualizado com sucesso.' : 'Cliente cadastrado com sucesso.');
      await loadData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao criar cliente.');
    } finally {
      setLoading(false);
    }
  }

  async function createTransportType(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!transportForm.name.trim()) {
      setError('Preencha o nome do tipo de transporte.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (editingTransportTypeId) {
        await api.patch(`/transport-types/${editingTransportTypeId}`, transportForm);
      } else {
        await api.post('/transport-types', transportForm);
      }
      setTransportForm({ name: '', description: '' });
      setEditingTransportTypeId(null);
      setSuccess(editingTransportTypeId ? 'Tipo de transporte atualizado com sucesso.' : 'Tipo de transporte cadastrado com sucesso.');
      await loadData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao criar tipo de transporte.');
    } finally {
      setLoading(false);
    }
  }

  async function createItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!itemForm.sku.trim() || !itemForm.name.trim()) {
      setError('Preencha SKU e nome do item.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      await api.post('/items', itemForm);
      setItemForm({ sku: '', name: '', description: '' });
      setSuccess('Item cadastrado com sucesso.');
      await loadData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Falha ao criar item.');
    } finally {
      setLoading(false);
    }
  }

  function toggleAuthorizedTransportType(id: string) {
    setClientForm((current) => ({
      ...current,
      authorizedTransportTypeIds: current.authorizedTransportTypeIds.includes(id)
        ? current.authorizedTransportTypeIds.filter((entry) => entry !== id)
        : [...current.authorizedTransportTypeIds, id],
    }));
  }

  function loadClientForEdit(client: Client) {
    setEditingClientId(client.id);
    setClientForm({
      code: client.code,
      name: client.name,
      authorizedTransportTypeIds: client.authorizedTransportTypes?.map((entry) => entry.transportTypeId) ?? [],
    });
  }

  function loadTransportTypeForEdit(transportType: TransportType) {
    setEditingTransportTypeId(transportType.id);
    setTransportForm({
      name: transportType.name,
      description: transportType.description ?? '',
    });
  }

  return (
    <Panel title="Cadastros Basicos" description="Gestao de clientes, tipos de transporte e itens previamente cadastrados.">
      {error ? <div className="message error">{error}</div> : null}
      {success ? <div className="message success">{success}</div> : null}

      <div className="two-columns">
        <div className="stack">
          <div className="form-card">
            <h3>Cliente</h3>
            <form className="stack" onSubmit={createClient}>
              <div className="form-grid">
                <label>
                  Codigo
                  <input
                    required
                    minLength={2}
                    maxLength={50}
                    value={clientForm.code}
                    onChange={(event) => setClientForm((current) => ({ ...current, code: event.target.value }))}
                    disabled={loading}
                  />
                </label>
                <label>
                  Nome
                  <input
                    required
                    minLength={3}
                    maxLength={120}
                    value={clientForm.name}
                    onChange={(event) => setClientForm((current) => ({ ...current, name: event.target.value }))}
                    disabled={loading}
                  />
                </label>
              </div>
              <div className="list">
                {transportTypes.map((transportType) => (
                  <label className="checkbox-row" key={transportType.id}>
                    <input
                      type="checkbox"
                      checked={clientForm.authorizedTransportTypeIds.includes(transportType.id)}
                      onChange={() => toggleAuthorizedTransportType(transportType.id)}
                      disabled={loading}
                    />
                    {transportType.name}
                  </label>
                ))}
              </div>
              <button className="primary" type="submit" disabled={loading}>
                {editingClientId ? 'Atualizar cliente' : 'Salvar cliente'}
              </button>
              {editingClientId ? (
                <button
                  className="secondary"
                  type="button"
                  onClick={() => {
                    setEditingClientId(null);
                    setClientForm({ code: '', name: '', authorizedTransportTypeIds: [] });
                  }}
                >
                  Cancelar edicao
                </button>
              ) : null}
            </form>
          </div>

          <div className="form-card">
            <h3>Tipo de Transporte</h3>
            <form className="stack" onSubmit={createTransportType}>
              <label>
                Nome
                <input
                  required
                  minLength={3}
                  maxLength={80}
                  value={transportForm.name}
                  onChange={(event) => setTransportForm((current) => ({ ...current, name: event.target.value }))}
                  disabled={loading}
                />
              </label>
              <label>
                Descricao
                <input
                  maxLength={200}
                  value={transportForm.description}
                  onChange={(event) => setTransportForm((current) => ({ ...current, description: event.target.value }))}
                  disabled={loading}
                />
              </label>
              <button className="primary" type="submit" disabled={loading}>
                {editingTransportTypeId ? 'Atualizar transporte' : 'Salvar transporte'}
              </button>
              {editingTransportTypeId ? (
                <button
                  className="secondary"
                  type="button"
                  onClick={() => {
                    setEditingTransportTypeId(null);
                    setTransportForm({ name: '', description: '' });
                  }}
                >
                  Cancelar edicao
                </button>
              ) : null}
            </form>
          </div>

          <div className="form-card">
            <h3>Item</h3>
            <form className="stack" onSubmit={createItem}>
              <div className="form-grid">
                <label>
                  SKU
                  <input
                    required
                    minLength={3}
                    maxLength={50}
                    value={itemForm.sku}
                    onChange={(event) => setItemForm((current) => ({ ...current, sku: event.target.value }))}
                    disabled={loading}
                  />
                </label>
                <label>
                  Nome
                  <input
                    required
                    minLength={3}
                    maxLength={120}
                    value={itemForm.name}
                    onChange={(event) => setItemForm((current) => ({ ...current, name: event.target.value }))}
                    disabled={loading}
                  />
                </label>
              </div>
              <label>
                Descricao
                <input
                  maxLength={200}
                  value={itemForm.description}
                  onChange={(event) => setItemForm((current) => ({ ...current, description: event.target.value }))}
                  disabled={loading}
                />
              </label>
              <button className="primary" type="submit" disabled={loading}>
                Salvar item
              </button>
            </form>
          </div>
        </div>

        <div className="stack">
          <div className="table-card">
            <h3>Clientes</h3>
            <table>
              <thead>
                <tr>
                  <th>Codigo</th>
                  <th>Nome</th>
                  <th>Transportes autorizados</th>
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => (
                  <tr key={client.id}>
                    <td>{client.code}</td>
                    <td>{client.name}</td>
                    <td>{client.authorizedTransportTypes?.map((entry) => entry.transportType.name).join(', ') || 'Nenhum'}</td>
                    <td>
                      <button className="secondary" type="button" onClick={() => loadClientForEdit(client)}>
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-card">
            <h3>Tipos de Transporte</h3>
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Descricao</th>
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {transportTypes.map((transportType) => (
                  <tr key={transportType.id}>
                    <td>{transportType.name}</td>
                    <td>{transportType.description || '-'}</td>
                    <td>
                      <button className="secondary" type="button" onClick={() => loadTransportTypeForEdit(transportType)}>
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-card">
            <h3>Itens</h3>
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Nome</th>
                  <th>Descricao</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.sku}</td>
                    <td>{item.name}</td>
                    <td>{item.description || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Panel>
  );
}
