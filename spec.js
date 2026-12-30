// Convierte el documento OpenAPI de Ragnos en la lista de módulos del panel.
// Un módulo es toda ruta que además tiene "<ruta>/getFieldsConfig".
function readModules(spec) {
  const paths = spec.paths ?? {};
  const schemas = spec.components?.schemas ?? {};

  return Object.keys(paths)
    .filter((path) => paths[`${path}/getFieldsConfig`])
    .map((path) => {
      const list = paths[path].get;
      const listSchema = list?.responses?.["200"]?.content?.["application/json"]?.schema;
      const ref = listSchema?.properties?.data?.items?.$ref ?? "";
      const record = schemas[ref.split("/").pop()] ?? {};
      const required = new Set(record.required ?? []);
      return {
        path,
        name: list?.tags?.[0] ?? path,
        canSave: Boolean(paths[`${path}/save`]),
        fields: Object.entries(record.properties ?? {}).map(([name, field]) => ({
          name,
          label: field.title ?? "",
          type: [field.type].flat().join(" | ") + (field.format ? ` (${field.format})` : ""),
          required: required.has(name),
          readOnly: Boolean(field.readOnly),
          options: field.enum ?? [],
        })),
      };
    });
}
