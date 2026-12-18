import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { map, Observable, tap } from 'rxjs';
import { CombatPlayerUpdate, PickUpItemPlayerUpdate, PlayerSpec, StatAllocationPayload } from '../models/player-spec.model';
import { PlayerWallet } from '../components/player-wallet/player-wallet';
import { groupAndSortInventory } from '../utils/wallet-grouping.util';
import { GroupedWalletCategory, WalletResponse } from '../models/player-wallet.model';
import { SimpleMoveResult } from '../models/move-response.model';

@Service()
export class PlayerService {
    private readonly http = inject(HttpClient)
    private readonly playerSignal = signal<PlayerSpec | null>(null);
    private readonly walletSignal = signal<WalletResponse | null>(null);

    readonly player = this.playerSignal.asReadonly();

    readonly wallet = computed<GroupedWalletCategory[] | null>(() => {
        const walletData = this.walletSignal();

        return walletData && groupAndSortInventory(walletData.items);
    });

    getPlayerSpec(): Observable<PlayerSpec> {
        return this.http.get<PlayerSpec>(`${environment.apiUrl}player`).pipe(
            tap((state) => this.playerSignal.set(state))
        );
    }

    getPlayerWallet(): Observable<WalletResponse> {
        return this.http.get<WalletResponse>(`${environment.apiUrl}wallet`).pipe(
            tap((state) => this.walletSignal.set(state))
        );
    }

    updatePlayerSpec(playload: StatAllocationPayload): Observable<PlayerSpec> {
        return this.http.put<PlayerSpec>(`${environment.apiUrl}player`, playload).pipe(
            tap((state) => this.playerSignal.set(state))
        );
    }

    applyCombatResult(combat: CombatPlayerUpdate): void {
        this.playerSignal.update((current) => {
            if (!current) return current;

            return {
                ...current,
                currentMana: combat.currentMana,
                currentEndurance: combat.currentEndurance,
                experienceGained: combat.experienceGained,
                level: combat.level,
                currentLevelExperience: combat.currentLevelExperience,
                maxCurrentLevelExperience: combat.maxCurrentLevelExperience,
                availableStatPoints: combat.availableStatPoints,
                statPointsGained: combat.statPointsGained
            };
        });
    }

    applyItemPickUpResult(update: PickUpItemPlayerUpdate): void {
        this.playerSignal.update((current) => {
            if (!current) return current;

            return {
                ...current,
                currentEndurance: update.currentEndurance,
            };
        });

        this.walletSignal.set(update.updatedWallet);
    }

    updateMana(update: SimpleMoveResult): void {
        this.playerSignal.update((current) => {
            if (!current) return current;

            return {
                ...current,
                currentMana: update.currentMana,
            };
        });
    }
}
