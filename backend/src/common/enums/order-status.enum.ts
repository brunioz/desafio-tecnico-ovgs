export enum SalesOrderStatusEnum {
  CRIADA = 'CRIADA',
  PLANEJADA = 'PLANEJADA',
  AGENDADA = 'AGENDADA',
  EM_TRANSPORTE = 'EM_TRANSPORTE',
  ENTREGUE = 'ENTREGUE',
}

export const ORDER_STATUS_FLOW: SalesOrderStatusEnum[] = [
  SalesOrderStatusEnum.CRIADA,
  SalesOrderStatusEnum.PLANEJADA,
  SalesOrderStatusEnum.AGENDADA,
  SalesOrderStatusEnum.EM_TRANSPORTE,
  SalesOrderStatusEnum.ENTREGUE,
];
