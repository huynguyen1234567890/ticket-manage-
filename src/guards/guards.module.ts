import { Module } from '@nestjs/common';
import { RolesGuard } from './role.guards';

@Module({
    providers:[
        RolesGuard,
    ],
    exports:[
        RolesGuard,
    ]
})
export class GuardsModule {}
