export interface CardRecord {
  id: string;
  name: string;
  url: string | null;
  cover: { color: string };
  desc: string;
  badges: {
    attachments: number;
    comments?: number;
  };
}

export default CardRecord;
