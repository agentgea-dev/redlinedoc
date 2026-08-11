import { extractClauses } from "./src/lib/clauses";
console.log("GOV:", extractClauses("Governed by the laws of Indonesia."));
console.log("USD:", extractClauses("Project fee is USD 8,000 payable on completion."));
