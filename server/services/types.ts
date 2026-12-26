export interface ProviderSource {
  url: string;
  title: string;
  publicationDate?: string;
  retrievalDate: string;
  jurisdiction?: string;
  dataProvider: string;
}

export interface ProviderStatus {
  id: string;
  name: string;
  role: string;
  configured: boolean;
  note: string;
}
