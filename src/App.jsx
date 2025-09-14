import React from 'react';
import { useTranslation } from "react-i18next"
import { DataTableDemo   } from "./components/DataTable"


export default function App() {
  return (
    <div className="p-6">
      <DataTableDemo/>
    </div>
  )
}