import { ProductType } from '../types/digitalTwin';
import { buildMotorModel, ModelBuildResult } from './motorModel';
import { buildServoMotorModel } from './servoMotorModel';
import { buildStepperMotorModel } from './stepperMotorModel';
import { buildBldcMotorModel } from './bldcMotorModel';
import { buildTurbineGeneratorModel } from './turbineModel';

export type { ModelBuildResult };
export type ModelBuilder = () => ModelBuildResult;

export const MODEL_BUILDERS: Record<ProductType, ModelBuilder> = {
  INDUCTION_MOTOR: buildMotorModel,
  SERVO_MOTOR: buildServoMotorModel,
  STEPPER_MOTOR: buildStepperMotorModel,
  BLDC_MOTOR: buildBldcMotorModel,
  TURBINE_MOTOR: buildTurbineGeneratorModel,
};
