import { NextResponse } from "next/server";
import { getUnitOptionsFromExcel } from "@/lib/excel-units";
import { REQUEST_FORM_TYPES } from "@/lib/form-templates";

export async function GET() {
  const units = await getUnitOptionsFromExcel();
  return NextResponse.json({
    units,
    formTypes: REQUEST_FORM_TYPES,
  });
}
