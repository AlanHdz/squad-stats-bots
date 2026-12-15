import { HttpException, HttpStatus } from "@nestjs/common";

export class DeviceUnverifiedException extends HttpException {
  constructor() {
    super(
      {
        statusCode: HttpStatus.PRECONDITION_REQUIRED,
        code: 'DEVICE_UNVERIFIED',
        message: 'Este dispositivo aún no esta verificado'
      },
      HttpStatus.PRECONDITION_REQUIRED
    )
  }
}