import { HttpClient } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { map, Observable, switchMap, tap } from 'rxjs';
import { WorldMetadata } from '../models/world/world-metadata.model';
import { TiledMapData } from '../models/world/tiled-map-data.model';
import { TiledTilesetReference } from '../models/world/tiled-tileset-reference.model';
import { MoveOutputDto } from '../models/move-response.model';

@Service()
export class GameService {
    http = inject(HttpClient)
    readonly worldMetadata = signal<WorldMetadata | null>(null);

    loadPlayerWorld(): Observable<TiledMapData> {
      return this.getWorldMetadata().pipe(
        tap(metadata => this.worldMetadata.set(metadata)),
        switchMap(metadata => this.getTilesetFile(metadata.worldFileName).pipe(
          map(tiledMap => this.rewriteTilesetUrls(tiledMap, metadata.worldBasePath))
        ))
      );
    }

    private getWorldMetadata(): Observable<WorldMetadata> {
        return this.http.get<WorldMetadata>(`${environment.apiUrl}world`);
    }

    private getTilesetFile(fileUrl: string): Observable<TiledMapData> {
        return this.http.get<TiledMapData>(fileUrl);
    }

    public move(x: number, y: number): Observable<MoveOutputDto> {
        return this.http.post<MoveOutputDto>(`${environment.apiUrl}move`, {x: x, y: y});
    }

    private rewriteTilesetUrls(tiledMap: TiledMapData, baseUrl: string): TiledMapData {
        const updatedTilesets: TiledTilesetReference[] = (tiledMap.tilesets ?? []).map((tileset) => ({
            ...tileset,
            ...(tileset.image
            ? { image: new URL(tileset.image, baseUrl).href }
            : {}),
        }));

        return {
            ...tiledMap,
            tilesets: updatedTilesets,
        };
    }
}
