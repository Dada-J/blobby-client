import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { environment } from '../../environments/environment';
import { Observable } from 'rxjs';
import { PlayerSpec } from '../models/player-spec.model';

@Service()
export class PlayerService {
    http = inject(HttpClient)

    getPlayerSpec(): Observable<PlayerSpec> {
        return this.http.get<PlayerSpec>(`${environment.apiUrl}player`);
    }
}
