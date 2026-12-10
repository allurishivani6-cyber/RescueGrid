import { InventoryItem, Supplier } from '../types/domain.js';
import { generateStructuredAgentJson } from '../config/gemini.js';
import { SupplierAgentOutputSchema } from '../validators/agentSchemas.js';
import { runTrackedAgent } from './baseAgent.js';

export async function runSupplierAgent(params: {
  runId: string;
  suppliers: Supplier[];
  inventory: InventoryItem[];
  isSimulated: boolean;
  simulationSessionId?: string | null;
}) {
  return runTrackedAgent({
    runId: params.runId,
    agentKey: 'supplier_intelligence',
    isSimulated: params.isSimulated,
    simulationSessionId: params.simulationSessionId,
    execute: async () => {
      const activeSuppliers = params.suppliers.filter((s) => s.status !== 'unavailable');
      const lowStock = params.inventory
        .filter((item) => item.available_quantity <= item.low_stock_threshold)
        .map((item) => ({
          item_name: item.product_name,
          warehouse_name: item.warehouse_name || item.warehouse_id,
          available_quantity: item.available_quantity,
          threshold: item.low_stock_threshold,
        }));

      const totalStock = params.inventory.reduce((sum, i) => sum + i.available_quantity, 0);

      const ai = await generateStructuredAgentJson({
        agentName: 'Supplier Intelligence Agent',
        systemInstruction:
          'You are the RescueGrid Supplier Intelligence Agent. Only report verified supplier stock quantities. Never recommend allocating beyond available stock.',
        prompt: JSON.stringify({
          active_suppliers: activeSuppliers.map((s) => ({
            id: s.id,
            name: s.name,
            score: s.fulfilment_capacity_score,
          })),
          total_available_units: totalStock,
          low_stock_alerts: lowStock,
        }),
        schema: SupplierAgentOutputSchema,
        fallback: () => ({
          active_suppliers_count: activeSuppliers.length,
          low_stock_alerts: lowStock,
          recommended_supplier_ids: activeSuppliers
            .sort((a, b) => b.fulfilment_capacity_score - a.fulfilment_capacity_score)
            .map((s) => s.id),
          summary: `${activeSuppliers.length} active regional supplier(s) holding ${totalStock} available supply units (${lowStock.length} low-stock alert(s)).`,
        }),
      });

      return {
        summary: `Supplier Agent found ${totalStock} available units across ${activeSuppliers.length} active regional supplier(s).`,
        activitySeverity: lowStock.length > 0 ? 'warning' : 'success',
        output: {
          ...ai.data,
          total_available_units: totalStock,
          provider: ai.provider,
        },
      };
    },
  });
}
