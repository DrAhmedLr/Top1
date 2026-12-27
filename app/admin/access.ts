import { getOperatorSession } from '@/lib/operatorAuth';

export async function getOperator() {
  return getOperatorSession();
}
