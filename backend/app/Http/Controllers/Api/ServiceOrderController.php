<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ServiceOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ServiceOrderController extends Controller
{
    private const STATUSES = ['intake', 'diagnosing', 'awaiting_approval', 'waiting_parts', 'in_progress', 'ready_for_pickup', 'completed', 'cancelled'];

    public function index(Request $request): JsonResponse
    {
        $query = ServiceOrder::query()->with(['customer', 'location', 'product', 'assignedTo'])->latest();
        if (! $request->user()->hasFullAccess()) {
            $query->where('location_id', $request->user()->location_id);
        } elseif ($request->filled('location_id')) {
            $query->where('location_id', $request->integer('location_id'));
        }
        if ($request->filled('status')) {
            $query->where('status', (string) $request->string('status'));
        }
        $page = $query->paginate(min(100, max(1, $request->integer('per_page', 25))));

        return response()->json(['data' => $page->getCollection()->map(fn (ServiceOrder $order): array => $this->serialize($order)), 'meta' => ['total' => $page->total(), 'current_page' => $page->currentPage(), 'last_page' => $page->lastPage()]]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customerId' => 'nullable|exists:customers,id', 'locationId' => 'required|exists:locations,id',
            'productId' => 'nullable|exists:products,id', 'serialNumber' => 'nullable|string|max:150',
            'vehicleRegistration' => 'nullable|string|max:50', 'issueDescription' => 'required|string|max:5000',
            'diagnosis' => 'nullable|string|max:5000', 'partsUsed' => 'nullable|array',
            'partsUsed.*.name' => 'required_with:partsUsed|string|max:255', 'partsUsed.*.quantity' => 'nullable|numeric|min:0',
            'estimatedCost' => 'nullable|numeric|min:0', 'assignedToId' => 'nullable|exists:users,id', 'dueAt' => 'nullable|date',
        ]);
        abort_unless($request->user()->canAccessLocation($data['locationId']), 403);
        $order = ServiceOrder::query()->create([
            'reference' => 'SRV-'.Str::upper(Str::random(10)), 'customer_id' => $data['customerId'] ?? null,
            'location_id' => $data['locationId'], 'product_id' => $data['productId'] ?? null,
            'serial_number' => $data['serialNumber'] ?? null, 'vehicle_registration' => $data['vehicleRegistration'] ?? null,
            'issue_description' => $data['issueDescription'], 'diagnosis' => $data['diagnosis'] ?? null,
            'parts_used' => $data['partsUsed'] ?? [], 'estimated_cost' => $data['estimatedCost'] ?? 0,
            'assigned_to_id' => $data['assignedToId'] ?? null, 'opened_by_id' => $request->user()->id, 'due_at' => $data['dueAt'] ?? null, 'status' => 'intake',
        ]);

        return response()->json(['data' => $this->serialize($order->load(['customer', 'location', 'product', 'assignedTo']))], 201);
    }

    public function update(Request $request, ServiceOrder $serviceOrder): JsonResponse
    {
        abort_unless($request->user()->canAccessLocation($serviceOrder->location_id), 403);
        $data = $request->validate([
            'diagnosis' => 'sometimes|nullable|string|max:5000', 'partsUsed' => 'sometimes|array',
            'partsUsed.*.name' => 'required|string|max:255', 'partsUsed.*.quantity' => 'nullable|numeric|min:0',
            'estimatedCost' => 'sometimes|numeric|min:0', 'actualCost' => 'sometimes|nullable|numeric|min:0',
            'assignedToId' => 'sometimes|nullable|exists:users,id', 'dueAt' => 'sometimes|nullable|date',
            'status' => ['sometimes', Rule::in(self::STATUSES)],
        ]);
        $mapped = [];
        foreach (['diagnosis' => 'diagnosis', 'partsUsed' => 'parts_used', 'estimatedCost' => 'estimated_cost', 'actualCost' => 'actual_cost', 'assignedToId' => 'assigned_to_id', 'dueAt' => 'due_at', 'status' => 'status'] as $input => $column) {
            if (array_key_exists($input, $data)) {
                $mapped[$column] = $data[$input];
            }
        }
        if (($mapped['status'] ?? null) === 'completed') {
            $mapped['closed_at'] = now();
        } elseif (($mapped['status'] ?? null) === 'cancelled') {
            $mapped['closed_at'] = now();
        } elseif (isset($mapped['status'])) {
            $mapped['closed_at'] = null;
        }
        $serviceOrder->update($mapped);

        return response()->json(['data' => $this->serialize($serviceOrder->fresh(['customer', 'location', 'product', 'assignedTo']))]);
    }

    private function serialize(ServiceOrder $order): array
    {
        return [
            'id' => $order->id, 'reference' => $order->reference, 'customer' => $order->customer?->name,
            'locationId' => $order->location_id, 'location' => $order->location?->name,
            'product' => $order->product?->name, 'productId' => $order->product_id,
            'serialNumber' => $order->serial_number, 'vehicleRegistration' => $order->vehicle_registration,
            'issueDescription' => $order->issue_description, 'diagnosis' => $order->diagnosis,
            'partsUsed' => $order->parts_used ?? [], 'estimatedCost' => $order->estimated_cost, 'actualCost' => $order->actual_cost,
            'assignedTo' => $order->assignedTo?->name, 'status' => $order->status,
            'dueAt' => $order->due_at?->toISOString(), 'createdAt' => $order->created_at?->toISOString(), 'closedAt' => $order->closed_at?->toISOString(),
        ];
    }
}
