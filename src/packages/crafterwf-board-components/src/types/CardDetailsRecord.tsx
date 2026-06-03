import { WorkflowComment } from '../api/workflowApi';
import { WorkflowTask } from '../api/taskApi';

export interface CardDetailsRecord {
  attachedDocuments: Array<{
    id: string;
    name: string;
    url: string;
    path?: string;
  }> | null;

  attachedContentItems: Array<any> | null;

  attachments?: Array<{
    id: string;
    name?: string;
    url?: string;
    _type?: string;
  }> | null;

  comments?: WorkflowComment[] | null;
  tasks?: WorkflowTask[] | null;
}

export default CardDetailsRecord;
