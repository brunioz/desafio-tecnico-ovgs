export interface TransportType {
  id: string;
  name: string;
  description?: string;
}

export interface Client {
  id: string;
  code: string;
  name: string;
  authorizedTransportTypes?: Array<{
    transportTypeId: string;
    transportType: TransportType;
  }>;
}

export interface Item {
  id: string;
  sku: string;
  name: string;
  description?: string;
}

export interface SalesOrderItem {
  itemId: string;
  quantity: number;
  item: Item;
}

export interface DeliverySchedule {
  deliveryDate: string;
  windowStart: string;
  windowEnd: string;
  confirmedAt?: string | null;
}

export interface SalesOrder {
  id: string;
  code: string;
  status: 'CRIADA' | 'PLANEJADA' | 'AGENDADA' | 'EM_TRANSPORTE' | 'ENTREGUE';
  clientId: string;
  transportTypeId: string;
  client: Client;
  transportType: TransportType;
  items: SalesOrderItem[];
  schedule?: DeliverySchedule | null;
  createdAt?: string;
}
