// Packaged shared WAAFELSS payload, 2026-11-28. Keep aligned with the reviewed R2 helper.
export default {
  "schema_version": "0.1",
  "helper_type": "waafelss",
  "version": "0.1",
  "status": "active",
  "profiles": {
    "ap_months": {
      "scope": "AP",
      "age_unit": "months",
      "min_age": 0,
      "max_age": 12
    },
    "ap_years": {
      "scope": "AP",
      "age_unit": "years",
      "min_age": 0,
      "max_age": 14
    },
    "ccp_months": {
      "scope": "CCP",
      "age_unit": "months",
      "min_age": 0,
      "max_age": 12
    },
    "ccp_years": {
      "scope": "CCP",
      "age_unit": "years",
      "min_age": 0,
      "max_age": 14
    }
  },
  "rules": {
    "weight": {
      "months": {
        "kg_per_month": 0.5,
        "offset_kg": 4
      },
      "years": [
        {
          "max_age_years": 5,
          "kg_per_year": 2,
          "offset_kg": 8
        },
        {
          "kg_per_year": 3,
          "offset_kg": 7
        }
      ]
    },
    "adrenaline": {
      "dose_rule": {
        "type": "weight_based_single",
        "factor": 0.01,
        "unit": "mg"
      },
      "concentration_mg_per_ml": 0.1
    },
    "amiodarone": {
      "dose_rule": {
        "type": "weight_based_single",
        "factor": 5,
        "unit": "mg"
      },
      "concentration_mg_per_ml": 50
    },
    "fluids": {
      "dose_rule": {
        "type": "weight_based_single",
        "factor": 10,
        "unit": "mL"
      },
      "note": "Up to 3 doses total (10ml/kg x 3)"
    },
    "energy": {
      "max_joules": 360,
      "joules_per_kg": {
        "AP": [
          4
        ],
        "CCP": [
          4,
          6,
          8,
          8
        ]
      }
    },
    "systolic_bp": {
      "offset_mmhg": 70,
      "mmhg_per_year": 2,
      "missing_age": "Age required"
    },
    "dextrose_10": {
      "indication": "cardiac_arrest_rosc",
      "dose_rule": {
        "type": "weight_based_single",
        "factor": 2,
        "unit": "mL",
        "max": 50
      }
    },
    "sga": {
      "match": "all",
      "size_separator": " OR ",
      "bands": [
        {
          "min_weight_kg": 2,
          "below_weight_kg": 5,
          "size": "1"
        },
        {
          "min_weight_kg": 5,
          "max_weight_kg": 12,
          "size": "1.5"
        },
        {
          "min_weight_kg": 10,
          "below_weight_kg": 25,
          "size": "2"
        },
        {
          "min_weight_kg": 25,
          "max_weight_kg": 35,
          "size": "2.5"
        },
        {
          "above_weight_kg": 35,
          "note": "Consider adult SGA sizes"
        }
      ]
    },
    "ett": {
      "min_age_years": 8,
      "below_minimum": "Not used below 8 years",
      "age_divisor": 4,
      "uncuffed_offset_mm": 4,
      "cuffed_offset_mm": 3.5,
      "round_to_mm": 0.5,
      "depth_age_divisor": 2,
      "depth_offset_cm": 12,
      "missing_age": "Age required"
    }
  },
  "waafelss": {
    "inputs": [
      "age"
    ],
    "fields": [
      "age",
      "weight",
      "adrenaline",
      "amiodarone",
      "fluids",
      "sga",
      "ett",
      "energy",
      "systolic_bp",
      "dextrose_10"
    ]
  },
  "cpr": {
    "inputs": [
      "age"
    ],
    "fields": [
      "age",
      "weight",
      "adrenaline",
      "amiodarone",
      "fluids",
      "sga",
      "ett",
      "energy",
      "systolic_bp",
      "dextrose_10"
    ]
  },
  "pediatrics": {
    "inputs": [
      "age",
      "weight_kg"
    ],
    "fields": [
      "weight",
      "adrenaline",
      "amiodarone",
      "fluids",
      "sga",
      "ett",
      "energy",
      "systolic_bp",
      "dextrose_10"
    ]
  }
};
