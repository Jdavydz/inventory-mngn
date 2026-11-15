<?php

namespace App\Services;

use App\Models\AccountingPeriod;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class PeriodLockService {
    public function canPostToDate( string $date ): bool {
        $carbonDate = Carbon::parse( $date );

        $lockedPeriod = AccountingPeriod::query()
        ->where( 'status', 'locked' )
        ->where( 'start_date', '<=', $carbonDate )
        ->where( 'end_date', '>=', $carbonDate )
        ->exists();

        return ! $lockedPeriod;
    }

    public function validatePostingDate( string $date ): void {
        if ( ! $this->canPostToDate( $date ) ) {
            $period = AccountingPeriod::query()
            ->where( 'status', 'locked' )
            ->where( 'start_date', '<=', Carbon::parse( $date ) )
            ->where( 'end_date', '>=', Carbon::parse( $date ) )
            ->first();

            throw new \RuntimeException(
                "Cannot post to locked period: {$period->name} ({$period->start_date->format('Y-m-d')} to {$period->end_date->format('Y-m-d')})"
            );
        }
    }

    public function getActivePeriod( string $date ): ?AccountingPeriod {
        $carbonDate = Carbon::parse( $date );

        return AccountingPeriod::query()
        ->where( 'start_date', '<=', $carbonDate )
        ->where( 'end_date', '>=', $carbonDate )
        ->first();
    }

    public function closePeriod( int $periodId, int $userId ): AccountingPeriod {
        $period = AccountingPeriod::findOrFail( $periodId );

        if ( $period->status !== 'open' ) {
            throw new \RuntimeException( 'Period is not open' );
        }

        $period->update( [
            'status' => 'closed',
            'closed_by_id' => $userId,
            'closed_at' => now(),
        ] );

        return $period;
    }

    public function lockPeriod( int $periodId, int $userId ): AccountingPeriod {
        $period = AccountingPeriod::findOrFail( $periodId );

        if ( $period->status === 'locked' ) {
            throw new \RuntimeException( 'Period is already locked' );
        }

        $period->update( [
            'status' => 'locked',
            'locked_by_id' => $userId,
            'locked_at' => now(),
        ] );

        return $period;
    }

    public function reopenPeriod( int $periodId ): AccountingPeriod {
        $period = AccountingPeriod::findOrFail( $periodId );

        if ( $period->status === 'locked' ) {
            throw new \RuntimeException( 'Cannot reopen a locked period. Unlock it first.' );
        }

        $period->update( [
            'status' => 'open',
            'closed_by_id' => null,
            'closed_at' => null,
        ] );

        return $period;
    }

    public function unlockPeriod( int $periodId ): AccountingPeriod {
        $period = AccountingPeriod::findOrFail( $periodId );

        $period->update( [
            'status' => 'closed',
            'locked_by_id' => null,
            'locked_at' => null,
        ] );

        return $period;
    }

    public function createMonthlyPeriods( int $year ): array {
        $periods = [];

        for ( $month = 1; $month <= 12; $month++ ) {
            $start = Carbon::create( $year, $month, 1 );
            $end = $start->copy()->endOfMonth();

            $period = AccountingPeriod::create( [
                'name' => $start->format( 'F Y' ),
                'start_date' => $start,
                'end_date' => $end,
                'status' => 'open',
            ] );

            $periods[] = $period;
        }

        return $periods;
    }
}
