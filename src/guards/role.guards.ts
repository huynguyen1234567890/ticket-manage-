import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
 

@Injectable()
export class RolesGuard implements CanActivate {

		constructor (
						private reflector: Reflector
				){}

	canActivate(
		context: ExecutionContext,
	): boolean | Promise<boolean> | Observable<boolean> {

		const roles= this.reflector.getAllAndOverride<string[]>('roles' , [
					context.getHandler(),
					context.getClass(),
				]);

		if (!roles){
			return true;
		}

		const request = context.switchToHttp().getRequest();
		const user = request.session?.user; 

		if (!user) {
		return false; // Chưa đăng nhập / Session hết hạn
		}

		return roles.includes(user.role);
	}
}