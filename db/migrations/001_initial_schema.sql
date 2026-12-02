CREATE SEQUENCE return_reference_sequence;

CREATE TABLE return_requests (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference text NOT NULL UNIQUE DEFAULT ('RET-' || nextval('return_reference_sequence')::text),
  customer_name text NOT NULL CHECK (length(trim(customer_name)) > 0),
  customer_email text NOT NULL CHECK (length(trim(customer_email)) > 0),
  order_number text NOT NULL CHECK (length(trim(order_number)) > 0),
  item_identifier text NOT NULL CHECK (length(trim(item_identifier)) > 0),
  item_name text NOT NULL CHECK (length(trim(item_name)) > 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  reason text NOT NULL CHECK (reason IN ('Damaged', 'Wrong Item', 'Size Issue', 'Not As Described', 'Changed Mind')),
  status text NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Review', 'Approved', 'Rejected', 'Completed')),
  resolution text CHECK (resolution IN ('Refund', 'Replacement', 'Store Credit')),
  refund_amount numeric(12, 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT valid_resolution CHECK (
    (status IN ('Approved', 'Completed') AND resolution IS NOT NULL AND
      ((resolution = 'Refund' AND refund_amount IS NOT NULL AND refund_amount > 0)
       OR (resolution IN ('Replacement', 'Store Credit') AND refund_amount IS NULL)))
    OR (status IN ('Open', 'In Review', 'Rejected') AND resolution IS NULL AND refund_amount IS NULL)
  ),
  CONSTRAINT valid_soft_delete CHECK (deleted_at IS NULL OR status IN ('Open', 'Rejected'))
);

-- A removed Open request remains live until it reaches a final status.
CREATE UNIQUE INDEX return_requests_one_live_item
  ON return_requests (lower(trim(order_number)), lower(trim(item_identifier)))
  WHERE status NOT IN ('Rejected', 'Completed');

CREATE INDEX return_requests_list_created ON return_requests (created_at DESC, id DESC) WHERE deleted_at IS NULL;
CREATE INDEX return_requests_status_reason ON return_requests (status, reason) WHERE deleted_at IS NULL;

CREATE TABLE request_notes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id bigint NOT NULL REFERENCES return_requests(id),
  body text NOT NULL CHECK (length(trim(body)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX request_notes_chronological ON request_notes (request_id, created_at, id);
